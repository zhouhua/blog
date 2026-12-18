export type Flow = 'drag' | 'manual' | 'prompt';

export interface Scenario {
  id: string;
  label: string;
  flow: Flow;
  feature: string;
  action: string;
  purpose: string;
  pane: string;
  note: string;
  usageKey?: string;
  framework?: string;
  limited?: string;
}

function drag(id: string, label: string, action: string, purpose: string, note: string, pane = label): Scenario {
  return {
    action,
    feature: id === 'ScreenRecording' ? '' : id === 'Accessibility' ? 'accessibility' : 'settings',
    flow: 'drag',
    id,
    label,
    note,
    pane,
    purpose,
  };
}

function prompt(
  id: string,
  label: string,
  action: string,
  purpose: string,
  feature: string,
  framework: string,
  key: string,
  note: string,
  limited?: string,
): Scenario {
  return {
    action,
    feature,
    flow: 'prompt',
    framework,
    id,
    label,
    note,
    pane: label,
    purpose,
    ...(key && { usageKey: `NS${key}UsageDescription` }),
    ...(limited && { limited }),
  };
}

function manual(id: string, label: string, action: string, purpose: string, note: string, pane = label): Scenario {
  return { action, feature: 'settings', flow: 'manual', id, label, note, pane, purpose };
}

function folder(id: string, label: string, action: string, purpose: string): Scenario {
  return manual(id, label, action, purpose, '让用户选择要处理的文件或目录，再尝试实际读写。单次选择不代表整个文件夹都已授权。', '文件和文件夹');
}

export const scenarios = [
  drag('ScreenRecording', '屏幕录制', '录制演示', '录制屏幕上的操作，制作教程。', '使用录屏预检确认结果。若系统提示重新启动应用，重启后再检查。', '屏幕与系统音频录制'),
  drag('Accessibility', '辅助功能', '排列窗口', '读取并调整其他应用的窗口位置。', '检查当前进程是否受信任。部分系统版本会显示「设备控制和数据访问」。'),
  drag('InputMonitoring', '输入监控', '显示按键', '在教学视频中显示当前按下的快捷键。', '检查是否可以监听输入事件。仅在用户开启按键显示时申请。'),
  drag('FullDiskAccess', '完全磁盘访问', '备份资料', '备份用户指定的受保护数据。', '没有通用检测接口。让用户关闭浮条，再验证所需的备份操作。只处理单个文件时应优先使用文件选择器。'),
  prompt('Camera', '摄像头', '开启视频', '在录制教程时显示你的摄像头画面。', 'camera', 'AVFoundation', 'Camera', '录制声音需要单独申请麦克风权限。'),
  prompt('Microphone', '麦克风', '录制旁白', '为当前视频录制解说。', 'microphone', 'AVFoundation', 'Microphone', '麦克风权限不包含系统音频。'),
  prompt('Photos', '照片', '导入照片', '从照片图库挑选封面。', 'photos', 'Photos', 'PhotoLibrary', 'macOS 11 起可用。若只获得部分访问，应用只能使用获准的资源。', '仅允许所选照片'),
  prompt('PhotosAddOnly', '仅添加照片', '保存到照片', '将导出的作品添加到照片图库。', 'photos', 'Photos', 'PhotoLibraryAdd', 'macOS 11 起可用。只写入新照片时，无需请求读取整个图库。'),
  prompt('Contacts', '联系人', '邀请协作者', '从通讯录选择要邀请的联系人。', 'contacts', 'Contacts', 'Contacts', '只在用户决定从通讯录选择时请求。'),
  prompt('Calendars', '日历完整访问', '查看日程', '读取已有日程并安排录制时间。', 'calendars', 'EventKit', 'CalendarsFullAccess', 'macOS 13 及更早版本使用 NSCalendarsUsageDescription。仅写入不代表允许读取日程。', '仅添加日程'),
  prompt('CalendarsWriteOnly', '仅添加日程', '加入日历', '将预约时间写入日历，无需读取其他事件。', 'calendars', 'EventKit', 'CalendarsWriteOnly', '仅写入要求 macOS 14 或更高版本。'),
  prompt('Reminders', '提醒事项', '创建提醒', '为待处理的导出任务创建提醒事项。', 'reminders', 'EventKit', 'RemindersFullAccess', 'macOS 13 及更早版本使用 NSRemindersUsageDescription。'),
  prompt('SpeechRecognition', '语音识别', '生成字幕', '识别视频中的语音并转换成字幕。', 'speech-recognition', 'Speech', 'SpeechRecognition', '处理已有音频和从麦克风实时采集是两个操作。'),
  prompt('Location', '定位服务', '标记地点', '在作品中标注当前位置。', 'location', 'CoreLocation', 'Location', 'macOS 11 起可用。申请后由宿主按需获取位置。'),
  prompt('Bluetooth', '蓝牙', '连接遥控器', '连接蓝牙遥控器来控制录制。', 'bluetooth', 'CoreBluetooth', 'BluetoothAlways', '库只初始化蓝牙管理器，设备扫描与连接由宿主完成。'),
  prompt('Notifications', '通知', '开启完成提醒', '当视频导出完成时发送通知。', 'notifications', 'UserNotifications', '', '查询通知状态也是异步操作。收到 requesting 后继续轮询。'),
  prompt('Focus', '专注模式状态', '减少打扰', '根据你的专注状态推迟非紧急提醒。', 'focus', 'Intents', 'FocusStatus', 'macOS 12 起可用。读取专注状态不会更改专注模式。'),
  prompt('MediaLibrary', '媒体与 Apple Music', '选择配乐', '从媒体库选择背景音乐。', 'media-library', 'StoreKit', 'AppleMusic', 'macOS 11 起可用。曲目播放和订阅资格需另行判断。'),
  prompt('PersonalVoice', '个人声音', '朗读文稿', '用已创建的个人声音朗读文稿。', 'personal-voice', 'AVFAudio', '', 'macOS 14 起可用。设备或系统不支持时返回 unsupported。'),
  folder('Documents', '文稿', '打开文稿', '读取用户在「文稿」中选择的项目。'),
  folder('Desktop', '桌面', '保存到桌面', '把本次导出保存到桌面。'),
  folder('Downloads', '下载', '导入素材', '从下载目录打开用户选择的素材包。'),
  folder('NetworkVolumes', '网络宗卷', '打开共享素材', '读取已挂载共享盘上的素材。'),
  folder('RemovableVolumes', '可移除宗卷', '从存储卡导入', '从连接的存储卡读取照片。'),
  folder('FilesAndFolders', '文件和文件夹', '打开项目', '打开用户指定的项目目录。'),
  manual('LocalNetwork', '本地网络', '连接投屏设备', '连接同一网络里的演示屏。', '由真实的局域网通信触发。配置 NSLocalNetworkUsageDescription，使用 Bonjour 时还需声明服务类型。连接失败也可能是设备离线。'),
  manual('SystemAudio', '仅系统录音', '录制应用声音', '录制应用播放的声音，不采集画面。', '由音频采集接口触发并检查结果。请勿用屏幕录制状态推断音频权限。', '屏幕与系统音频录制'),
  manual('Automation', '自动化', '控制演示文稿', '向已运行的演示应用发送翻页指令。', '此入口只打开概览。要申请特定目标的授权，请配置 NSAppleEventsUsageDescription，在工作线程使用 automation_access 并指定目标和事件。'),
  manual('AppManagement', 'App 管理', '更新配套工具', '安装已确认的配套工具更新。', '仅在用户授权的更新流程中，由宿主检查目标应用和安装结果。'),
  manual('HomeKit', '家庭', '调节灯光', '在录制开始时调整家庭灯光。', '由宿主初始化家庭服务并检查配件是否可用。'),
  manual('Motion', '运动与健身', '开启头部跟踪', '使用支持的耳机提供头部运动数据。', '由宿主检查硬件能力和相应的运动服务授权。'),
  manual('RemoteDesktop', '远程桌面', '发起远程协助', '为用户明确选择的协助会话共享桌面。', '由宿主确认会话范围，并检查实际连接是否成功。'),
  manual('Passkeys', '通行密钥访问', '使用通行密钥', '在支持的浏览器中登录账户。', '由符合条件的浏览器完成认证流程。以系统返回的认证结果为准。'),
  manual('Pasteboard', '剪贴板', '粘贴图片', '将用户复制的图片粘贴到画布。', '等用户执行粘贴后检查结果，不主动读取剪贴板。'),
  manual('AppData', 'App 数据', '迁移配置', '导入用户选定的旧版应用数据。', '只在迁移时访问允许的数据，检查实际读取结果。'),
  manual('DeveloperTools', '开发者工具', '运行调试工具', '检查开发环境中指定工具的运行条件。', '打开设置不会解除签名、沙盒或设备管理限制。'),
  manual('LoginItems', '登录项', '设置开机启动', '让星图在用户登录后启动。', '由宿主注册登录项并查询服务状态。', '登录项与扩展'),
  manual('SensitiveContent', '敏感内容警告', '查看内容警告设置', '了解系统的敏感内容警告选项。', '这是设置快捷入口，不代表应用已获得读取或分析内容的权限。'),
  manual('PrivacySecurity', '隐私与安全', '查看隐私设置', '检查各项隐私设置。', '这是通用设置入口。根据实际资源选择具体的权限接口。'),
] as const;

export const flows = {
  drag: '拖动授权',
  manual: '手动确认',
  prompt: '系统弹窗',
};

export type Decision = 'denied' | 'granted' | 'limited';
export const decisions = { denied: '已拒绝', granted: '已允许', limited: '部分授权' };

export function shortcutOnly(scenario: Scenario) {
  return ['PrivacySecurity', 'SensitiveContent'].includes(scenario.id);
}
