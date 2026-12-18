import { Folder, Presentation, Settings2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { type Decision, type Scenario, shortcutOnly } from './_scenarios';
import styles from './demo.module.css';
import ui from './scenario.module.css';

export function AppIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="11" fill="url(#sky)" />
      <path fill="#72dafa" d="M2 29 16 18 40 44H13Q2 44 2 34Z" />
      <path fill="#4d56bc" d="M2 34 20 24 46 36Q45 46 35 46H13Q2 46 2 34Z" />
      <path fill="white" d="M29 6Q30 15 39 16Q30 17 29 26Q28 17 19 16Q28 15 29 6M13 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
      <path d="M6 41 29 28 46 19V35Q46 46 35 46H13Q8 46 6 41Z" fill="#131857" opacity=".8" />
    </svg>
  );
}

const questions: Record<string, string> = {
  Calendars: '完全访问你的日历',
  CalendarsWriteOnly: '向日历添加日程',
  Contacts: '访问你的联系人',
  Desktop: '访问「桌面」文件夹中的文件',
  Documents: '访问「文稿」文件夹中的文件',
  Downloads: '访问「下载」文件夹中的文件',
  FilesAndFolders: '访问「文稿」文件夹中的文件',
  Focus: '查看你的专注模式状态',
  Location: '使用你的位置',
  MediaLibrary: '访问媒体资料库',
  NetworkVolumes: '访问网络宗卷上的文件',
  Notifications: '发送通知',
  Photos: '访问你的照片',
  PhotosAddOnly: '向照片图库添加照片',
  Reminders: '访问提醒事项',
  RemovableVolumes: '访问可移除宗卷上的文件',
};

export function Prompt({ cancel, decide, scenario }: {
  cancel: () => void;
  scenario: Scenario;
  decide: (result: Decision) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
      return () => dialog.close();
    }
    dialog.open = true;
    return () => {
      dialog.open = false;
    };
  }, []);
  return (
    <dialog
      className={ui.prompt}
      ref={dialogRef}
      aria-labelledby="request-title"
      onCancel={cancel}
    >
      <AppIcon />
      <small>
        网页模拟 ·
        {scenario.label}
      </small>
      <strong id="request-title">
        允许「星图」
        {questions[scenario.id] ?? `使用${scenario.label}`}
        吗？
      </strong>
      <p>{scenario.purpose}</p>
      {scenario.flow === 'manual' && <p>由模拟文件访问触发，打开设置不会发起此请求。</p>}
      <button onClick={() => decide('granted')}>允许</button>
      {scenario.limited && <button onClick={() => decide('limited')}>{scenario.limited}</button>}
      <button onClick={() => decide('denied')}>不允许</button>
    </dialog>
  );
}

export function OtherPane({ back, decide, decision, scenario }: {
  scenario: Scenario;
  decision: Decision | null;
  decide: (value: Decision) => void;
  back: () => void;
}) {
  const manual = scenario.flow === 'manual';
  const shortcut = shortcutOnly(scenario);
  const folder = scenario.pane === '文件和文件夹';
  const nested = folder || scenario.id === 'Automation';
  const resource = folder ? (scenario.id === 'FilesAndFolders' ? '文稿' : scenario.label) : 'Keynote';
  return (
    <>
      <strong>{scenario.label}</strong>
      <p>{scenario.purpose}</p>
      {manual
        ? (
            <>
              {!shortcut && (
                <div className={styles.list}>
                  {nested && (
                    <div className={styles.row}>
                      <AppIcon />
                      星图
                    </div>
                  )}
                  <div className={styles.row}>
                    {nested
                      ? (
                          <>
                            {folder ? <Folder size={17} color="#4093df" /> : <Presentation size={17} color="#4093df" />}
                            {resource}
                          </>
                        )
                      : (
                          <>
                            <AppIcon />
                            星图
                          </>
                        )}
                    <button
                      role="switch"
                      aria-label={`星图 · ${scenario.label}`}
                      aria-checked={decision === 'granted'}
                      onClick={() => decide(decision === 'granted' ? 'denied' : 'granted')}
                    />
                  </div>
                </div>
              )}
              <div className={ui.review}>
                <Settings2 size={23} />
                <strong>{shortcut ? '设置快捷入口' : '需要手动确认'}</strong>
                <p>{scenario.note}</p>
                <button onClick={back}>{shortcut ? '返回星图' : '返回星图验证'}</button>
              </div>
            </>
          )
        : decision
          ? (
              <div className={styles.list}>
                <div className={styles.row}>
                  <AppIcon />
                  星图
                  <button
                    role="switch"
                    aria-label={`允许星图使用${scenario.label}`}
                    aria-checked={decision === 'granted'}
                    onClick={() => decide(decision === 'granted' ? 'denied' : 'granted')}
                  />
                </div>
                {scenario.limited && <button className={ui.partial} onClick={() => decide('limited')}>{scenario.limited}</button>}
              </div>
            )
          : <div className={styles.empty}>请先在星图中发起申请</div>}
      {!manual && <p>{scenario.note}</p>}
    </>
  );
}
