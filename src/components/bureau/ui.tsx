"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Petits éléments communs aux pages du Bureau. */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-headline text-3xl sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-[#5c5148]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Btn({
  variant = "light",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "dark" | "light" | "danger" }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "dark" && "bg-[#19232e] text-white hover:bg-[#2b3a4c]",
        variant === "light" && "border border-[#b58a62] bg-white text-[#19232e] hover:bg-[#f4ece2]",
        variant === "danger" && "border border-[#a8506e] bg-white text-[#7d3450] hover:bg-[#f1d6de]",
        className
      )}
      {...props}
    />
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-b border-[#cfc3b5]">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "min-h-11 border-b-[3px] px-3 sm:px-4 text-sm",
            value === t.id ? "border-[#8a6342] font-semibold" : "border-transparent hover:border-[#d6bb9d]"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border border-[#e4dbd0] bg-white", className)} {...props} />;
}

/** Zone à hauteur limitée, avec une barre de défilement toujours visible. */
export function ScrollBox({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div tabIndex={0} className={cn("bureau-scroll max-h-[68vh] overflow-auto", className)} {...props} />;
}

export function Pill({ tone = "sand", children }: { tone?: "sand" | "rose" | "green" | "dark"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-md px-2.5 py-0.5 text-[13px]",
        tone === "sand" && "bg-[#f4ece2] text-[#5c5148]",
        tone === "rose" && "bg-[#f1d6de] text-[#7d3450]",
        tone === "green" && "bg-[#dcead9] text-[#2f5a2a]",
        tone === "dark" && "bg-[#19232e] text-white"
      )}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  className,
  hideTitle = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
  /** Quand le contenu affiche déjà son propre titre. */
  hideTitle?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className={cn("bureau-scroll bg-white", className)}>
        <DialogHeader className={cn(hideTitle && "sr-only")}>
          <DialogTitle className="font-headline text-2xl font-medium">{title}</DialogTitle>
          <DialogDescription className={cn(description ? "text-[#5c5148]" : "sr-only")}>
            {description || title}
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirmer",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description} className="max-w-md">
      <div className="flex flex-wrap justify-end gap-2">
        <Btn onClick={onClose}>Annuler</Btn>
        <Btn
          variant="dark"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </Btn>
      </div>
    </Modal>
  );
}

export const FIELD =
  "min-h-11 rounded-lg border border-[#cfc3b5] bg-white px-3 text-sm text-[#19232e] focus:outline-none focus:ring-2 focus:ring-[#8a6342]";
