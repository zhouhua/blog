import { useState } from 'react';

const steps = ['打开设置', '拖入应用', '打开开关', '已检测到授权'];
const icon = <span className="inline-grid size-11 place-items-center rounded-xl bg-linear-to-br from-sky-400 to-indigo-700 text-2xl text-white shadow-md" aria-hidden="true">✦</span>;

export default function Demo() {
  const [step, setStep] = useState(0);
  return (
    <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-lg sm:p-8">
      <p className="text-sm">交互演示 · 不会访问系统设置或更改权限</p>
      <ol className="flex gap-2 text-sm" aria-live="polite">
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={step === i ? 'step' : undefined}
            className={`flex-1 border-t-4 pt-2 ${i <= step ? 'border-blue-500 font-bold' : 'border-border'}`}
          >
            {label}
          </li>
        ))}
      </ol>
      <div className="flex min-h-52 flex-wrap items-center justify-center gap-5 rounded-xl bg-sky-500/10 p-4">
        {step === 0 && (
          <button className="cursor-pointer rounded-lg bg-blue-700 px-5 py-2 text-white" onClick={() => setStep(1)}>打开系统设置</button>
        )}
        {step === 1 && (
          <button
            className="flex cursor-grab items-center gap-3 rounded-xl bg-card p-3 shadow-xl"
            draggable
            onDragStart={e => e.dataTransfer.setData('application/x-demo-app', 'star')}
            onClick={() => setStep(2)}
          >
            {icon}
            <span>
              星图
              <br />
              <small>拖入列表或点击添加</small>
            </span>
          </button>
        )}
        {step > 0 && (
          <div className="w-full max-w-xs rounded-xl border border-border bg-card p-4 shadow-md">
            <strong>系统设置 · 屏幕录制</strong>
            {step === 1
              ? (
                  <div
                    className="mt-3 rounded-lg border-2 border-dashed border-blue-500 py-6 text-center"
                    onDragOver={e => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer.getData('application/x-demo-app') === 'star')
                        setStep(2);
                    }}
                  >
                    将应用拖到这里
                  </div>
                )
              : (
                  <div className="mt-4 flex items-center gap-3">
                    {icon}
                    星图
                    <button
                      role="switch"
                      aria-label="允许星图录制屏幕"
                      aria-checked={step === 3}
                      className={`ml-auto w-12 cursor-pointer rounded-full p-1 ${step === 3 ? 'bg-blue-600' : 'bg-slate-500'}`}
                      onClick={() => setStep(step === 3 ? 2 : 3)}
                    >
                      <span className={`block size-5 rounded-full bg-white ${step === 3 ? 'translate-x-5' : ''}`} />
                    </button>
                  </div>
                )}
          </div>
        )}
      </div>
      <div className="flex justify-between gap-3">
        <span role="status">{['尚未授权', '等待添加应用', '已添加，请手动打开开关', '星图已获授权（模拟）'][step]}</span>
        <button className="cursor-pointer underline" onClick={() => setStep(0)}>重置</button>
      </div>
    </section>
  );
}
