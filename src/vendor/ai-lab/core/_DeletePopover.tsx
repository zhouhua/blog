import { Close, Content, Portal, Root, Trigger } from '@radix-ui/react-popover';
import { Button } from './ui/button';
import { Trash2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import styles from './_DeletePopover.module.css';
import { useLabLanguage } from './_language';

export default function DeletePopover({ description, disabled, label, name, onDelete }: {
  description: string;
  disabled?: boolean;
  label: string;
  name: string;
  onDelete: () => void;
}) {
  const { tr } = useLabLanguage();
  const descriptionId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLDialogElement>();

  return (
    <Root onOpenChange={(open) => {
      if (open)
        setContainer(triggerRef.current?.closest('dialog') ?? undefined);
    }}
    >
      <Trigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label={`${label} ${name}`}
          disabled={disabled}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive data-[state=open]:bg-destructive/10 data-[state=open]:text-destructive"
        >
          <Trash2 size={16} />
        </button>
      </Trigger>
      {/* A native modal dialog makes portals on document.body inert. */}
      <Portal container={container}>
        <Content
          aria-label={label}
          aria-describedby={descriptionId}
          align="end"
          sideOffset={5}
          collisionPadding={12}
          className={`${styles.panel} z-[60] max-h-[var(--radix-popover-content-available-height)] w-[min(19rem,90vw)] overflow-auto rounded-xl border border-border bg-card p-4 text-sm text-foreground shadow-xl`}
        >
          <p className="line-clamp-2 font-semibold wrap-anywhere">{name}</p>
          <p id={descriptionId} className="mt-1 leading-6 text-muted-foreground">{description}</p>
          <div className="mt-4 flex justify-end gap-2">
            <Close asChild>
              <Button type="button" variant="outline">{tr('取消')}</Button>
            </Close>
            <Close asChild>
              <Button type="button" variant="destructive" className="motion-safe:active:scale-95" disabled={disabled} onClick={onDelete}>
                {tr('删除')}
              </Button>
            </Close>
          </div>
        </Content>
      </Portal>
    </Root>
  );
}
