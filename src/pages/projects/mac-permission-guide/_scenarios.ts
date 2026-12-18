export const scenarios = [
  {
    action: '录制演示',
    feature: '',
    id: 'ScreenRecording',
    label: '屏幕录制',
    note: '使用录屏预检确认结果。若系统提示重新启动应用，重启后再检查。',
    pane: '屏幕与系统音频录制',
    purpose: '录制屏幕上的操作，制作教程。',
    scope: '即使正在使用其他应用程序，也允许下面的应用程序录制屏幕内容和音频。',
  },
  {
    action: '排列窗口',
    feature: 'accessibility',
    id: 'Accessibility',
    label: '辅助功能',
    note: '检查当前进程是否受信任。部分系统版本会显示「设备控制和数据访问」。',
    pane: '辅助功能',
    purpose: '读取并调整其他应用的窗口位置。',
    scope: '允许下列应用程序使用辅助功能来控制你的电脑。',
  },
  {
    action: '显示按键',
    feature: 'input-monitoring',
    id: 'InputMonitoring',
    label: '输入监控',
    note: '使用输入事件监听预检确认结果。只在用户开启按键显示时引导授权。',
    pane: '输入监控',
    purpose: '在教学视频中显示当前按下的快捷键。',
    scope: '即使正在使用其他应用程序，也允许下列应用程序监控键盘和鼠标输入。',
  },
  {
    action: '备份资料',
    feature: 'full-disk-access',
    id: 'FullDiskAccess',
    label: '完全磁盘访问',
    note: '请用户手动关闭浮条，再验证实际备份操作。只处理单个文件时应优先使用文件选择器。',
    pane: '完全磁盘访问',
    purpose: '备份用户指定的受保护数据。',
    scope: '允许下列应用程序访问这台电脑上的受保护文件。请只为信任的应用开启。',
  },
] as const;

export type Scenario = typeof scenarios[number];
