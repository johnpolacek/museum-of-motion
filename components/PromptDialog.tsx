"use client";

// A Prompt button and its dialog: the exhibit as a prompt for a coding agent, ready to copy.
// The Prompt button sends out a slow double ring every 10 seconds while `pulse` is on. Inside the
// open dialog, Copy prompt rings every 4 seconds until it is pressed.
import { Check, Copy, Terminal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion } from "@/lib/motion/gsap";
import { dialogMotion, type DialogMotion } from "@/lib/motion/recipes/component-motion";

type Ring = React.RefObject<HTMLSpanElement | null>;
type PulseOptions = {
  every: number;
  duration: number;
  gap?: number;
  /** A steady outward wave, like a broadcast: it brightens, then travels on and fades at an even pace. */
  signal?: boolean;
};

/**
 * Rings out of a button every `every` seconds while `on`, one per ref, `gap` seconds apart. Each ring
 * sits at its full size, set in CSS by --grow, and scales up from the button's own box, so it moves
 * out the same distance on every side. Never under reduced motion.
 */
function usePulse(rings: Ring[], { every, duration, gap = 0, signal = false }: PulseOptions, on: boolean) {
  useEffect(() => {
    const els = rings.map((r) => r.current).filter((el): el is HTMLSpanElement => !!el);
    if (!on || !els.length || prefersReducedMotion()) return;
    const tl = gsap.timeline({ repeat: -1, delay: every - duration - gap * (els.length - 1) });
    els.forEach((el, i) => {
      const button = el.parentElement!;
      const at = i * gap;
      const from = { scaleX: button.offsetWidth / el.offsetWidth, scaleY: button.offsetHeight / el.offsetHeight };
      if (!signal) {
        tl.fromTo(el, { ...from, opacity: 0.3 }, { scaleX: 1, scaleY: 1, opacity: 0, duration, ease: "power2.out", immediateRender: false }, at);
        return;
      }
      const rise = duration * 0.12;
      tl.fromTo(el, from, { scaleX: 1, scaleY: 1, duration, ease: "sine.out", immediateRender: false }, at)
        .fromTo(el, { opacity: 0 }, { opacity: 0.3, duration: rise, ease: "none", immediateRender: false }, at)
        .to(el, { opacity: 0, duration: duration - rise, ease: "none" }, at + rise);
    });
    tl.to({}, { duration: every - tl.duration() });
    return () => {
      tl.kill();
      gsap.set(els, { opacity: 0 });
    };
  }, [rings, every, duration, gap, signal, on]);
}

type Props = { title: string; getPrompt: () => string; pulse: boolean };

export function PromptDialog({ title, getPrompt, pulse }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ringA = useRef<HTMLSpanElement>(null);
  const ringB = useRef<HTMLSpanElement>(null);
  const copyRing = useRef<HTMLSpanElement>(null);
  const [promptRings] = useState(() => [ringA, ringB]);
  const [copyRings] = useState(() => [copyRing]);
  const motion = useRef<DialogMotion | null>(null);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!dialog.current) return;
    const m = dialogMotion(dialog.current);
    motion.current = m;
    return () => {
      m.revert();
      motion.current = null;
    };
  }, []);

  // Ambient, so the Prompt button rests with the stage: off when paused or while the dialog is open.
  usePulse(promptRings, { every: 10, duration: 3.2, gap: 1.1, signal: true }, pulse && !shown);
  usePulse(copyRings, { every: 4, duration: 1.2 }, shown && !copied);

  const open = () => {
    setText(getPrompt());
    setCopied(false);
    setShown(true);
    motion.current?.open();
  };
  const close = () => motion.current?.close();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // No clipboard access: select the text so the visitor can copy it by hand.
      const pre = dialog.current?.querySelector("pre");
      if (pre) getSelection()?.selectAllChildren(pre);
    }
  };

  return (
    <>
      <button type="button" className="ctl prompt-btn" onClick={open} aria-haspopup="dialog">
        <Terminal size={14} aria-hidden="true" />
        Prompt
        <span ref={ringA} className="prompt-ring" aria-hidden="true" />
        <span ref={ringB} className="prompt-ring" aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className="prompt-dialog"
        aria-labelledby="prompt-title"
        onClose={() => setShown(false)}
        // A click on the backdrop lands on the dialog itself, outside its box. Its padding is inside.
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const r = e.currentTarget.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
        }}
      >
        <div className="prompt-head">
          <h2 id="prompt-title">{title}</h2>
          <button type="button" className="ctl" onClick={close}>
            Close
          </button>
        </div>
        <p className="prompt-note">Copy this into your coding agent. It carries the stage’s current settings.</p>
        <pre tabIndex={0}>{text}</pre>
        <div className="prompt-foot">
          <button type="button" className="ctl solid" onClick={copy} aria-live="polite">
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            {copied ? "Copied" : "Copy prompt"}
            <span ref={copyRing} className="prompt-ring" aria-hidden="true" />
          </button>
        </div>
      </dialog>
    </>
  );
}
