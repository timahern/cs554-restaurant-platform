import {
    useEffect,
    useLayoutEffect,
    useRef,
    useId,
  } from "react";
  
  import type { ReactNode } from "react";
  
  interface DashboardModalProps {
    title: string;
    children: ReactNode;
    onClose: () => void;
    submitting?: boolean;
    wide?: boolean;
  }
  
  const focusableSelector = [
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "a[href]",
    "[tabindex]:not([tabindex='-1'])",
  ].join(", ");
  
  export default function DashboardModal({
    title,
    children,
    onClose,
    submitting = false,
    wide = false,
  }: DashboardModalProps) {
    const modalRef = useRef<HTMLElement>(null);
    const titleId = useId();
  
    const onCloseRef = useRef(onClose);
    const submittingRef = useRef(submitting);
  
    useLayoutEffect(() => {
      onCloseRef.current = onClose;
      submittingRef.current = submitting;
  
      if (submitting) {
        modalRef.current?.focus();
      }
    }, [onClose, submitting]);
  
    useLayoutEffect(() => {
      const previousFocus =
        document.activeElement as HTMLElement | null;
  
      const previousOverflow =
        document.body.style.overflow;
  
      document.body.style.overflow = "hidden";
  
      const modal = modalRef.current;
  
      const initialFocus =
        modal?.querySelector<HTMLElement>(
          "input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled])"
        );
  
      if (initialFocus) {
        initialFocus.focus();
      } else {
        modal?.focus();
      }
  
      return () => {
        document.body.style.overflow =
          previousOverflow;
  
        if (previousFocus?.isConnected) {
          previousFocus.focus();
        }
      };
    }, []);
  
    useEffect(() => {
      const handleKeyDown = (
        event: KeyboardEvent
      ) => {
        const modal = modalRef.current;
  
        if (!modal) return;
  
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
  
          if (!submittingRef.current) {
            onCloseRef.current();
          }
  
          return;
        }
  
        if (event.key !== "Tab") return;
  
        const focusableElements = Array.from(
          modal.querySelectorAll<HTMLElement>(
            focusableSelector
          )
        ).filter(
          (element) =>
            element.tabIndex >= 0 &&
            element.getClientRects().length > 0
        );
  
        if (focusableElements.length === 0) {
          event.preventDefault();
          modal.focus();
          return;
        }
  
        const first = focusableElements[0];
  
        const last =
          focusableElements[
            focusableElements.length - 1
          ];
  
        const active = document.activeElement;
  
        if (
          !modal.contains(active) ||
          active === modal
        ) {
          event.preventDefault();
  
          if (event.shiftKey) {
            last.focus();
          } else {
            first.focus();
          }
  
          return;
        }
  
        if (
          event.shiftKey &&
          active === first
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          active === last
        ) {
          event.preventDefault();
          first.focus();
        }
      };
  
      const handleFocusIn = (
        event: FocusEvent
      ) => {
        const modal = modalRef.current;
  
        if (
          modal &&
          event.target instanceof Node &&
          !modal.contains(event.target)
        ) {
          modal.focus();
        }
      };
  
      document.addEventListener(
        "keydown",
        handleKeyDown
      );
  
      document.addEventListener(
        "focusin",
        handleFocusIn
      );
  
      return () => {
        document.removeEventListener(
          "keydown",
          handleKeyDown
        );
  
        document.removeEventListener(
          "focusin",
          handleFocusIn
        );
      };
    }, []);
  
    return (
      <div className="dashboard-modal-overlay">
        <section
          ref={modalRef}
          className={`dashboard-modal ${
            wide ? "dashboard-modal-wide" : ""
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-busy={submitting}
          tabIndex={-1}
        >
          <div className="dashboard-modal-header">
            <h2 id={titleId}>{title}</h2>
  
            <button
              type="button"
              className="dashboard-modal-close"
              aria-label="Close dialog"
              onClick={onClose}
              disabled={submitting}
            >
              &times;
            </button>
          </div>
  
          {children}
        </section>
      </div>
    );
  }