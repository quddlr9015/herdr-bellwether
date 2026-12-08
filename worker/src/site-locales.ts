export const SITE_ORIGIN = "https://leagueoftokens.kohanacloud.com";
export const SITE_LOCALES = ["en", "ko", "ja", "zh-Hans"] as const;
export type SiteLocale = typeof SITE_LOCALES[number];
export const DEFAULT_LOCALE: SiteLocale = "en";
export const LANGUAGE_COOKIE = "lot_language";

export const LANGUAGE_NAMES = { en: "English", ko: "한국어", ja: "日本語", "zh-Hans": "简体中文" } as const;
export const SOCIAL_LOCALES = { en: "en_US", ko: "ko_KR", ja: "ja_JP", "zh-Hans": "zh_CN" } as const;

export function localePath(locale: SiteLocale): string {
  return `/${locale.toLowerCase()}/`;
}

export function pathLocale(path: string): SiteLocale | undefined {
  return SITE_LOCALES.find((locale) => path === localePath(locale) || path + "/" === localePath(locale));
}

function matchLanguage(tag: string): SiteLocale | undefined {
  const normalized = tag.toLowerCase();
  const primary = normalized.split("-")[0];
  if (primary === "zh" && !/(?:^|-)(?:hant|tw|hk|mo)(?:-|$)/.test(normalized)) return "zh-Hans";
  if (primary === "en" || primary === "ko" || primary === "ja") return primary;
}

export function preferredSiteLocale(headers: Headers): SiteLocale {
  const saved = headers.get("cookie")?.split(";").map((item) => item.trim()).find((item) => item.startsWith(LANGUAGE_COOKIE + "="));
  const chosen = saved?.slice(LANGUAGE_COOKIE.length + 1);
  if (chosen && (SITE_LOCALES as readonly string[]).includes(chosen)) return chosen as SiteLocale;

  const preferences = (headers.get("accept-language") ?? "").split(",").map((part) => {
    const [tag = "", weight] = part.trim().split(";");
    const score = weight === undefined ? 1 : Number(/^q\s*=\s*(\d(?:\.\d+)?)$/i.exec(weight.trim())?.[1]);
    return { tag: tag.trim(), score };
  }).filter(({ score }) => score > 0 && score <= 1)
    .sort((a, b) => b.score - a.score);

  for (const { tag } of preferences) {
    const matched = matchLanguage(tag);
    if (matched) return matched;
  }
  return DEFAULT_LOCALE;
}

export const SITE_COPY = {
  title: ["League of Tokens – AI Token Usage Tracker, Cost & Leaderboards", "League of Tokens – AI 토큰 사용량·비용 추적과 랭킹", "League of Tokens – AIトークン使用量・コスト・ランキング", "League of Tokens – AI Token 用量、成本和排行榜"],
  description: ["Track Claude Code, Codex, OpenCode, Gemini CLI and Qwen Code token usage and estimated costs. Compare rankings and join private leagues. Free for Mac, Windows and Linux.", "Claude Code, Codex, OpenCode, Gemini CLI와 Qwen Code의 토큰 사용량과 예상 비용을 확인하세요. 전체·국가 랭킹과 비공개 리그를 제공하는 무료 앱입니다.", "Claude Code、Codex、OpenCode、Gemini CLI、Qwen Codeのトークン使用量と推定コストを確認。世界・国別ランキングとプライベートリーグに対応する無料アプリ。", "跟踪 Claude Code、Codex、OpenCode、Gemini CLI 和 Qwen Code 的 Token 用量与预估成本，查看全球或国家排名，加入私密联赛。"],
  nav: ["Main navigation", "주 메뉴", "メインナビゲーション", "主导航"],
  language: ["Language", "언어", "言語", "语言"],
  usage: ["Usage", "사용량", "使用量", "用量"],
  ranking: ["Ranking", "랭킹", "ランキング", "排行榜"],
  tiers: ["Tiers", "티어", "ティア", "段位"],
  downloads: ["Downloads", "다운로드", "ダウンロード", "下载"],
  supported: ["For Claude Code, Codex, OpenCode, Gemini CLI and Qwen Code", "Claude Code, Codex, OpenCode, Gemini CLI, Qwen Code 지원", "Claude Code、Codex、OpenCode、Gemini CLI、Qwen Codeに対応", "支持 Claude Code、Codex、OpenCode、Gemini CLI 和 Qwen Code"],
  heading: ["See what your AI coding", "내 AI 사용량과", "AIコーディングの", "查看 AI 编程的"],
  emphasis: ["really costs", "예상 비용 한눈에", "使用量とコストを可視化", "用量和预估成本"],
  lead: ["League of Tokens sits in your menu bar or system tray and reads your AI tools’ local logs. See how many tokens you use, what they would cost, and where you rank.", "메뉴 막대나 시스템 트레이에서 AI 도구의 로컬 기록을 읽습니다. 토큰 사용량과 예상 비용, 전체 순위를 확인할 수 있어요.", "メニューバーやシステムトレイからAIツールのローカルログを読み取り、トークン使用量、推定コスト、ランキングを確認できます。", "应用在菜单栏或系统托盘读取 AI 工具的本地日志，展示 Token 用量、预估成本以及你的排名。"],
  version: ["Version", "버전", "バージョン", "版本"],
  free: ["Free", "무료", "無料", "免费"],
  other: ["All downloads", "모든 설치 파일", "すべてのインストーラー", "全部安装包"],
  mac: ["Download for Mac", "Mac용 다운로드", "Mac版をダウンロード", "下载 Mac 版"],
  windows: ["Download for Windows", "Windows용 다운로드", "Windows版をダウンロード", "下载 Windows 版"],
  linux: ["Download for Linux", "Linux용 다운로드", "Linux版をダウンロード", "下载 Linux 版"],
  heroAlt: ["App screen showing token usage and estimated cost", "토큰 사용량과 예상 비용을 보여주는 앱 화면", "トークン使用量と推定コストを表示するアプリ画面", "显示 Token 用量和预估成本的应用界面"],
  chartAlt: ["30-day usage chart and most-used models", "최근 30일 사용량 그래프와 많이 쓴 모델", "過去30日の使用量グラフとよく使うモデル", "过去 30 天的用量图和常用模型"],
  rankAlt: ["Monthly ranking with tier badges, tokens and cost", "티어, 토큰, 비용이 표시된 월간 랭킹", "ティア、トークン、コストを表示する月間ランキング", "显示段位、Token 和成本的月度排行榜"],
  usageTitle: ["Know what you use", "어떤 AI를 얼마나 쓰는지", "どのAIをどれだけ使ったか", "了解每款 AI 的用量"],
  usageSub: ["Your usage is calculated on your computer from the logs your AI tools already keep.", "AI 도구가 남기는 기록을 바탕으로 내 컴퓨터에서 사용량을 계산합니다.", "AIツールのログから、お使いのパソコンで使用量を計算します。", "应用根据 AI 工具已有的日志，在你的电脑上计算用量。"],
  cost: ["Cost and tokens", "예상 비용과 토큰", "コストとトークン", "预估成本和 Token"],
  costText: ["Today, this week and this month at a glance, with costs estimated by model.", "오늘·이번 주·이번 달 사용량과 모델별 예상 비용을 한눈에 봅니다.", "今日・今週・今月の使用量と、モデルごとの推定コストを確認できます。", "一眼查看今天、本周和本月的使用量，以及各模型的预估成本。"],
  month: ["The last 30 days", "최근 30일", "過去30日", "过去 30 天"],
  monthText: ["See daily usage split by AI tool and spot spikes.", "AI별 일일 사용량을 그래프로 보고 많이 쓴 날을 찾아보세요.", "AIツール別の日々の使用量をグラフで確認できます。", "按 AI 工具查看每日用量，找出用量集中的日期。"],
  models: ["Your models", "자주 쓰는 모델", "よく使うモデル", "常用模型"],
  modelsText: ["See which models you use most and how much each contributes to your estimated spend.", "가장 많이 쓰는 모델과 모델별 예상 비용 비중을 확인하세요.", "よく使うモデルと、推定コストに占める各モデルの割合を確認できます。", "查看用得最多的模型，以及各模型在预估支出中的占比。"],
  rankTitle: ["See where you stand", "내 사용량은 몇 위일까?", "自分の順位を確認", "看看你的排名"],
  rankSub: ["Sign in to share your totals on the leaderboard. Prompts, code and file names stay on your computer.", "로그인하면 집계한 사용량을 랭킹에 올릴 수 있어요. 프롬프트, 코드, 파일 이름은 컴퓨터에 남습니다.", "ログインすると集計した使用量をランキングに登録できます。プロンプト、コード、ファイル名はパソコンに残ります。", "登录后可将用量汇总分享到排行榜。提示词、代码和文件名保留在你的电脑上。"],
  world: ["Worldwide and by country", "전 세계·국가별 랭킹", "世界・国別ランキング", "全球和国家排名"],
  worldText: ["Compare tokens by day, week or month and explore usage on the world map.", "일간·주간·월간 토큰 사용량을 비교하고 세계 지도에서 국가별 기록을 볼 수 있어요.", "日・週・月ごとのトークン使用量を比べ、世界地図で国別の記録を確認できます。", "按天、周或月比较 Token 用量，并在世界地图上查看各国记录。"],
  private: ["Leagues with friends", "친구와 함께하는 리그", "友達とのリーグ", "好友联赛"],
  privateText: ["Create a private league, share the invite and compare only with members.", "비공개 리그를 만들고 초대 링크를 보내 멤버끼리 순위를 보세요.", "プライベートリーグを作成して招待リンクを共有し、仲間内で順位を比べられます。", "创建私密联赛并分享邀请，只和联赛成员比较排名。"],
  choice: ["Your choice", "공개 범위 설정", "公開範囲の設定", "公开范围设置"],
  choiceText: ["Hide your flag or opt out of the public leaderboard at any time.", "언제든 국기 표시를 끄거나 공개 랭킹에 참여하지 않도록 설정할 수 있어요.", "国旗を非表示にしたり、公開ランキングから外れたりできます。", "你可随时隐藏国旗或退出公开排行榜。"],
  tiersTitle: ["From Iron to Challenger", "아이언부터 챌린저까지", "アイアンからチャレンジャーまで", "从黑铁到王者"],
  tiersSub: ["Each month is a season. December 2026 ranks by global place: Gold is the top 50%, Challenger the top 1%. From January, Iron to Diamond come from passing token thresholds set from the season before, and Master and up from the top 6, 3 and 1%. Season results are saved on the third day of the following month.", "매달 새 시즌이 열려요. 2026년 12월 시즌은 전 세계 순위로 정해져요. 골드는 상위 50%, 챌린저는 상위 1%예요. 1월부터 아이언~다이아몬드는 지난 시즌 사용량으로 정한 토큰 기준을 넘으면 오르고, 마스터 이상은 상위 6%, 3%, 1%로 정해져요. 시즌 결과는 다음 달 3일에 확정됩니다.", "毎月が新しいシーズン。2026年12月は世界順位で決まり、ゴールドは上位50%、チャレンジャーは上位1%です。1月からはアイアン〜ダイヤモンドが前シーズンの利用量から決まるトークン基準で、マスター以上は上位6%・3%・1%で決まります。結果は翌月3日に確定します。", "每月开启一个新赛季。2026 年 12 月按全球排名：黄金为前 50%，王者为前 1%。从 1 月起，黑铁到钻石按上赛季用量定出的 token 标准晋级，大师及以上为前 6%、3%、1%。赛季结果在次月 3 日保存。"],
  macArm: ["Mac with Apple silicon", "Mac · Apple 칩", "Mac · Appleシリコン", "Mac · Apple 芯片"],
  macIntel: ["Mac with Intel", "Mac · Intel 칩", "Mac · Intel", "Mac · Intel 芯片"],
  m1: ["M1 and newer · DMG", "M1 이후 · DMG", "M1以降 · DMG", "M1 或更新 · DMG"],
  combined: ["x64 and ARM in one installer", "x64·ARM 통합 설치 파일", "x64・ARM共通インストーラー", "x64 和 ARM 通用安装包"],
  compact: ["Smaller installer", "크기가 작은 설치 파일", "小さいインストーラー", "体积较小的安装包"],
  macWinNote: ["The Mac apps are signed and notarized by Apple. Windows may show a warning when you first open the unsigned installer.", "Mac 앱은 Apple 서명과 공증을 받았습니다. Windows 설치 파일은 아직 서명되지 않아 처음 실행할 때 경고가 표시될 수 있어요.", "Mac版はAppleの署名と公証を受けています。Windows版のインストーラーは未署名のため、初回実行時に警告が表示される場合があります。", "Mac 应用已通过 Apple 签名和公证。Windows 安装包尚未签名，首次运行时可能出现警告。"],
  linuxNote: ["For Linux, make the AppImage executable (chmod +x). The tray icon needs a desktop with system tray support, such as GNOME with AppIndicator.", "Linux에서 AppImage에 실행 권한을 주세요(chmod +x). 트레이 아이콘을 보려면 GNOME의 AppIndicator처럼 시스템 트레이를 지원하는 환경이 필요합니다.", "LinuxではAppImageに実行権限を付けてください（chmod +x）。トレイアイコンにはGNOMEのAppIndicatorなど、システムトレイのサポートが必要です。", "在 Linux 上，请为 AppImage 添加执行权限（chmod +x）。托盘图标需要桌面环境支持系统托盘，例如启用了 AppIndicator 的 GNOME。"],
  integrations: ["Also available for {orca} and {herdr}. All versions share one account and leaderboard.", "{orca}와 {herdr}에서도 쓸 수 있어요. 계정과 랭킹은 모든 버전에서 공유합니다.", "{orca}と{herdr}でも使えます。アカウントとランキングは共通です。", "也可以在 {orca} 和 {herdr} 中使用。所有版本共享账号和排行榜。"],
  privacy: ["Privacy policy", "개인정보 처리방침", "プライバシーポリシー", "隐私政策"],
  release: ["Release notes", "릴리스 노트", "リリースノート", "版本说明"],
} as const;

export function siteText(locale: SiteLocale, key: keyof typeof SITE_COPY): string {
  return SITE_COPY[key][SITE_LOCALES.indexOf(locale)]!;
}
