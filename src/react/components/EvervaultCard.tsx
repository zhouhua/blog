import type { MouseEvent } from 'react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

function onMouseMove({ clientX, clientY, currentTarget }: MouseEvent<HTMLDivElement>) {
  const { left, top } = currentTarget.getBoundingClientRect();
  currentTarget.style.setProperty('--spot', `${clientX - left}px ${clientY - top}px`);
}

function EvervaultCard({
  className,
  text,
}: {
  text?: string;
  className?: string;
}) {
  const [randomString] = useState(() => generateRandomString(1500));

  return (
    <div
      className={cn(
        'bg-transparent aspect-square flex items-center justify-center w-full relative',
        className,
      )}
    >
      <div
        onMouseMove={onMouseMove}
        className="group rounded-2xl w-full relative overflow-hidden bg-transparent flex items-center justify-center h-full"
      >
        <CardPattern randomString={randomString} />
        <div className="relative z-10 flex items-center justify-center">
          <div className="relative h-44 w-44 rounded-full flex items-center justify-center text-xl">
            <div className="absolute w-full h-full bg-white/[0.8] dark:bg-[oklch(0.12_0.01_300)]/[0.8] blur-sm rounded-full" />
            <span className="z-20">{text}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function CardPattern({ randomString }: { randomString: string }) {
  const maskImage = 'radial-gradient(250px at var(--spot, 50% 50%), white, transparent)';
  const style = { maskImage, WebkitMaskImage: maskImage };

  return (
    <div aria-hidden="true" className="pointer-events-none motion-reduce:hidden">
      <div className="absolute inset-0 rounded-2xl [mask-image:linear-gradient(white,transparent)] group-hover:opacity-50" />
      <div
        className="absolute inset-0 rounded-2xl bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-secondary)] opacity-0 group-hover:opacity-100 backdrop-blur-xl transition duration-500"
        style={style}
      />
      <div
        className="absolute inset-0 rounded-2xl opacity-0 mix-blend-overlay group-hover:opacity-100"
        style={style}
      >
        <p className="absolute inset-x-0 text-xs h-full break-words whitespace-pre-wrap text-white font-mono font-bold transition duration-500">
          {randomString}
        </p>
      </div>
    </div>
  );
}

const characters
  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function generateRandomString(length: number) {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

export default EvervaultCard;
