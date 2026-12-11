export const SITE_ORIGIN = "https://tokenmonster.app";
/** Hosts that send every visit to the same path on SITE_ORIGIN: the website's old address and www. */
export const REDIRECTED_SITE_HOSTS = ["leagueoftokens.kohanacloud.com", "www.tokenmonster.app"];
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

/** The website's pages besides the home page, each under every language ("/ko/models"). */
export const SITE_PAGES = ["rank", "models", "skills", "download"] as const;
export type SitePage = "home" | (typeof SITE_PAGES)[number];

export const sitePath = (locale: SiteLocale, page: SitePage) => localePath(locale) + (page === "home" ? "" : page);

/** The language and page of a website path ("/ko/models"), or undefined for other paths. */
export function pathPage(path: string): { locale: SiteLocale; page: SitePage } | undefined {
  const [, prefix, rest] = /^\/([a-z-]+)\/([a-z]+)\/?$/.exec(path) ?? [];
  const locale = prefix ? pathLocale("/" + prefix + "/") : undefined;
  const page = SITE_PAGES.find((name) => name === rest);
  return locale && page ? { locale, page } : undefined;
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
  title: ["Token Monster – AI Token Usage Tracker, Cost & Leaderboards", "Token Monster – AI 토큰 사용량·비용 추적과 랭킹", "Token Monster – AIトークン使用量・コスト・ランキング", "Token Monster – AI Token 用量、成本和排行榜"],
  description: ["Track Claude Code, Codex, OpenCode, Gemini CLI and Qwen Code token usage and estimated costs. Compare rankings and join private leagues. Free for Mac, Windows and Linux.", "Claude Code, Codex, OpenCode, Gemini CLI와 Qwen Code의 토큰 사용량과 예상 비용을 확인하세요. 전체·국가 랭킹과 비공개 리그를 제공하는 무료 앱입니다.", "Claude Code、Codex、OpenCode、Gemini CLI、Qwen Codeのトークン使用量と推定コストを確認。世界・国別ランキングとプライベートリーグに対応する無料アプリ。", "跟踪 Claude Code、Codex、OpenCode、Gemini CLI 和 Qwen Code 的 Token 用量与预估成本，查看全球或国家排名，加入私密联赛。"],
  nav: ["Main navigation", "주 메뉴", "メインナビゲーション", "主导航"],
  language: ["Language", "언어", "言語", "语言"],
  usage: ["Usage", "사용량", "使用量", "用量"],
  ranking: ["Ranking", "랭킹", "ランキング", "排行榜"],
  tiers: ["Tiers", "티어", "ティア", "段位"],
  downloads: ["Downloads", "다운로드", "ダウンロード", "下载"],
  supported: ["For Claude Code, Codex, OpenCode, Gemini CLI and Qwen Code", "Claude Code, Codex, OpenCode, Gemini CLI, Qwen Code 지원", "Claude Code、Codex、OpenCode、Gemini CLI、Qwen Codeに対応", "支持 Claude Code、Codex、OpenCode、Gemini CLI 和 Qwen Code"],
  heading: ["Every token your AI eats,", "내 AI가 먹은 토큰,", "AIが食べたトークンを、", "AI 吃掉的每个 Token，"],
  emphasis: ["counted by your monster", "몬스터가 한눈에 보여줘요", "モンスターがひと目で", "由怪兽一目了然"],
  lead: ["Token Monster sits in your menu bar or system tray and reads your AI tools’ local logs. See how many tokens you use, what they would cost, and where you rank.", "메뉴 막대나 시스템 트레이에서 AI 도구의 로컬 기록을 읽습니다. 토큰 사용량과 예상 비용, 전체 순위를 확인할 수 있어요.", "メニューバーやシステムトレイからAIツールのローカルログを読み取り、トークン使用量、推定コスト、ランキングを確認できます。", "应用在菜单栏或系统托盘读取 AI 工具的本地日志，展示 Token 用量、预估成本以及你的排名。"],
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
  installer: ["Installer", "설치 파일", "インストーラー", "安装包"],
  macWinNote: ["The Mac apps are signed and notarized by Apple. Windows may show a warning when you first open the unsigned installer.", "Mac 앱은 Apple 서명과 공증을 받았습니다. Windows 설치 파일은 아직 서명되지 않아 처음 실행할 때 경고가 표시될 수 있어요.", "Mac版はAppleの署名と公証を受けています。Windows版のインストーラーは未署名のため、初回実行時に警告が表示される場合があります。", "Mac 应用已通过 Apple 签名和公证。Windows 安装包尚未签名，首次运行时可能出现警告。"],
  linuxNote: ["For Linux, make the AppImage executable (chmod +x). The tray icon needs a desktop with system tray support, such as GNOME with AppIndicator.", "Linux에서 AppImage에 실행 권한을 주세요(chmod +x). 트레이 아이콘을 보려면 GNOME의 AppIndicator처럼 시스템 트레이를 지원하는 환경이 필요합니다.", "LinuxではAppImageに実行権限を付けてください（chmod +x）。トレイアイコンにはGNOMEのAppIndicatorなど、システムトレイのサポートが必要です。", "在 Linux 上，请为 AppImage 添加执行权限（chmod +x）。托盘图标需要桌面环境支持系统托盘，例如启用了 AppIndicator 的 GNOME。"],
  integrations: ["Also available as a {herdr} mod, on the same account and leaderboard.", "{herdr} 모드로도 쓸 수 있고, 계정과 랭킹은 같아요.", "{herdr} のモッドとしても使え、アカウントとランキングは共通です。", "也可作为 {herdr} 模组使用，账号和排行榜相同。"],
  navHome: ["Home", "홈", "ホーム", "首页"],
  navRank: ["Rankings", "사용자 순위", "ユーザーランキング", "用户排行"],
  navModels: ["Models", "모델 순위", "モデルランキング", "模型排行"],
  teaserModel: ["Most used model this month", "이번 달 가장 많이 쓴 모델", "今月いちばん使われたモデル", "本月用量最多的模型"],
  teaserShare: ["of all tokens", "전체 토큰 중", "全トークン中", "占全部 Token"],
  teaserPeople: ["This month's ranking", "이번 달 사용자 순위", "今月のユーザーランキング", "本月用户排行"],
  teaserRiser: ["Rising this week", "이번 주 떠오르는 모델", "今週伸びているモデル", "本周上升最快的模型"],
  riserUp: ["Up {n} in 7 days · {users} people", "7일 전보다 {n}계단 · {users}명 사용", "7日前から{n}位アップ · {users}人が利用", "比 7 天前上升 {n} 位 · {users} 人使用"],
  riserNew: ["New this week · {users} people", "이번 주 처음 등장 · {users}명 사용", "今週初登場 · {users}人が利用", "本周新上榜 · {users} 人使用"],
  seeModels: ["See the model rankings →", "모델 순위 보기 →", "モデルランキングを見る →", "查看模型排行 →"],
  seeRank: ["See the full ranking →", "전체 순위 보기 →", "ランキングをすべて見る →", "查看完整排行 →"],
  seeMore: ["More →", "자세히 →", "詳しく →", "了解更多 →"],
  teaserSkills: ["Agent skills rising this week", "이번 주 뜨는 에이전트 스킬", "今週伸びているエージェントスキル", "本周上升的智能体技能"],
  seeSkills: ["See the skills →", "스킬 보기 →", "スキルを見る →", "查看技能 →"],
  appTitle: ["What the app shows", "앱에서 이렇게 보여요", "アプリでできること", "应用里能看到什么"],
  appLead: ["It lives in your menu bar. Click the monster to open it.", "메뉴 막대에 살고 있어요. 몬스터를 누르면 열려요.", "メニューバーに住んでいます。モンスターをクリックすると開きます。", "它住在菜单栏里，点一下怪兽就能打开。"],
  featTodayTitle: ["Today, at a glance", "오늘 먹은 토큰", "今日のトークン", "今天的 Token"],
  featTodayText: ["Today's tokens and what they would cost, with your Claude and Codex limits and when they reset.", "오늘 쓴 토큰과 예상 비용, Claude·Codex 사용 한도와 초기화까지 남은 시간을 보여줘요.", "今日使ったトークンと推定コスト、Claude・Codexの利用上限とリセットまでの時間を表示します。", "显示今天用掉的 Token 和预估成本，以及 Claude、Codex 的用量上限和重置时间。"],
  featHistoryTitle: ["Every day adds up", "하루하루 쌓이는 기록", "毎日の記録", "每天的记录"],
  featHistoryText: ["A chart of this week, this month or all time, and the models and skills you used most.", "이번 주·이번 달·누적 그래프와 가장 많이 쓴 모델과 스킬을 볼 수 있어요.", "今週・今月・累計のグラフと、よく使ったモデルやスキルを確認できます。", "查看本周、本月和累计图表，以及最常用的模型和技能。"],
  featRankTitle: ["See where you rank", "다른 사람과 순위 비교", "ランキングで比べる", "和别人比一比"],
  featRankText: ["Sign in to join the public board, or make a private league with friends.", "로그인하면 공개 순위에 오르고, 친구끼리 비공개 리그도 만들 수 있어요.", "ログインすると公開ランキングに参加でき、友だちと非公開リーグも作れます。", "登录后即可加入公开排行榜，也可以和朋友建私人联赛。"],
  gathering: ["Still counting. Check back soon.", "아직 집계 중이에요.", "集計中です。", "统计中，请稍后再来。"],
  place: ["#{n}", "{n}위", "{n}位", "第 {n} 名"],
  periodMonth: ["This month", "이번 달", "今月", "本月"],
  periodWeek: ["This week", "이번 주", "今週", "本周"],
  periodDay: ["Today", "오늘", "今日", "今天"],
  periodLastMonth: ["Last month", "지난달", "先月", "上月"],
  periodSeven: ["Last 7 days", "최근 7일", "過去7日", "最近 7 天"],
  metricTokens: ["Tokens", "토큰", "トークン", "Token"],
  metricCost: ["API cost", "API 환산", "API換算", "API 折算"],
  metricUsers: ["People", "쓰는 사람", "利用者", "使用人数"],
  allAi: ["All AI", "모든 AI", "すべてのAI", "全部 AI"],
  allModels: ["All", "전체", "すべて", "全部"],
  others: ["Others", "기타", "その他", "其他"],
  colPlayer: ["Player", "참가자", "参加者", "参与者"],
  colModel: ["Model", "모델", "モデル", "模型"],
  colChange: ["7 days", "7일", "7日", "7 天"],
  mostly: ["Mostly {maker}", "주로 {maker}", "主に{maker}", "主要用 {maker}"],
  rankHeading: ["Who used the most", "누가 가장 많이 썼을까", "いちばん使ったのは誰？", "谁用得最多"],
  rankLead: ["Token usage of the {n} people on the public ranking. Costs are converted at API list prices.", "공개 순위에 참여한 {n}명의 토큰 사용량이에요. 금액은 API 정가로 환산했어요.", "公開ランキングに参加している{n}人のトークン使用量です。金額はAPI定価で換算しています。", "公开排行中 {n} 人的 Token 用量。金额按 API 标价折算。"],
  showAll: ["Show places 11 to {n} →", "11위부터 {n}위까지 보기 →", "11位〜{n}位を見る →", "查看第 11 至 {n} 名 →"],
  showTop: ["Show the top 10 only", "상위 10명만 보기", "上位10人だけ表示", "只看前 10 名"],
  leaguesTitle: ["Leagues are in the app", "리그는 앱에서", "リーグはアプリで", "联赛在应用中"],
  leaguesText: ["Private leagues for friends or teams are made in the app and joined with an invite link. You can leave the public ranking anytime in the app's settings.", "친구나 팀끼리만 보는 비공개 리그는 앱에서 만들고 초대 링크로 모여요. 공개 순위에 나오고 싶지 않다면 앱 설정에서 끌 수 있어요.", "友達やチームだけのプライベートリーグはアプリで作り、招待リンクで集まります。公開ランキングに出たくない場合はアプリの設定でオフにできます。", "好友或团队的私密联赛在应用中创建，通过邀请链接加入。不想出现在公开排行中，可随时在应用设置里关闭。"],
  joinTitle: ["Want to be on the ranking?", "나도 순위에 올라가 볼까?", "ランキングに参加してみる？", "想登上排行榜？"],
  joinText: ["Install the app and sign in with GitHub or Google: your usage joins this ranking right away.", "앱을 설치하고 GitHub나 Google로 로그인하면 내 사용량이 이 순위에 바로 올라가요.", "アプリを入れてGitHubかGoogleでログインすると、使用量がすぐこのランキングに加わります。", "安装应用并用 GitHub 或 Google 登录，你的用量会立即加入排行。"],
  modelsHeading: ["The most used", "가장 많이 쓴", "いちばん使われている", "用量最多的"],
  modelsEmphasis: ["AI models", "AI 모델", "AIモデル", "AI 模型"],
  modelsLead: ["Tokens that {n} people actually used, added up by model. Costs are converted at API list prices.", "참여자 {n}명이 실제로 쓴 토큰을 모델별로 합쳤어요. 금액은 API 정가로 환산했어요.", "参加者{n}人が実際に使ったトークンをモデルごとに合計しています。金額はAPI定価で換算しています。", "汇总了 {n} 位参与者实际使用的 Token。金额按 API 标价折算。"],
  makerShare: ["Share by maker · tokens", "회사별 점유율 · 토큰 기준", "メーカー別シェア · トークン", "各厂商占比 · Token"],
  ofAll: ["Of all", "전체 중", "全体比", "占比"],
  people: ["{n} people", "{n}명", "{n}人", "{n} 人"],
  otherModels: ["{n} more models used by one person · {tokens} tokens", "한 명만 쓴 모델 {n}개 · {tokens} 토큰", "1人だけが使ったモデル{n}個 · {tokens}トークン", "仅 1 人使用的模型 {n} 个 · {tokens} Token"],
  modelsFine: ["Counted only from the daily per-model token totals the app uploads. Prompts, code and file names are never collected. A model only one person used is not named.", "순위는 앱이 올린 날짜별·모델별 토큰 합계로만 셉니다. 프롬프트, 코드, 파일 이름은 수집하지 않아요. 한 명만 쓴 모델은 이름을 보여 주지 않아요.", "ランキングはアプリが送る日別・モデル別のトークン合計だけで数えます。プロンプト、コード、ファイル名は収集しません。1人だけが使ったモデルは名前を表示しません。", "排行只根据应用上传的每日、每个模型的 Token 合计计算，不收集提示词、代码和文件名。仅 1 人使用的模型不显示名称。"],
  empty: ["Nothing here yet for this period.", "이 기간에는 아직 기록이 없어요.", "この期間の記録はまだありません。", "此期间暂无记录。"],
  tokensWord: ["tokens", "토큰", "トークン", "Token"],
  downloadLead: ["Install it and an icon appears in your menu bar (the system tray on Windows and Linux), reading your AI tools' logs on this computer.", "설치하면 메뉴 막대(Windows와 Linux는 시스템 트레이)에 아이콘이 생기고, AI 도구 기록을 이 컴퓨터에서 바로 읽어요.", "インストールするとメニューバー（WindowsとLinuxはシステムトレイ）にアイコンが現れ、このパソコンでAIツールの記録を読み取ります。", "安装后菜单栏（Windows 和 Linux 为系统托盘）会出现图标，直接在本机读取 AI 工具的日志。"],
  step1: ["Install and open", "설치하고 열기", "インストールして開く", "安装并打开"],
  step1Text: ["The first time, it reads the last 30 days and shows your usage.", "처음 열면 최근 30일 기록을 읽어 사용량을 보여 줘요.", "初回は過去30日の記録を読み取り、使用量を表示します。", "首次打开会读取最近 30 天的记录并显示用量。"],
  step2: ["Signing in is optional", "로그인은 선택", "ログインは任意", "登录可选"],
  step2Text: ["Sign in with GitHub or Google to join the rankings and leagues.", "GitHub나 Google로 로그인하면 순위와 리그에 참여해요.", "GitHubかGoogleでログインすると、ランキングとリーグに参加できます。", "用 GitHub 或 Google 登录即可参加排行和联赛。"],
  step3: ["Your logs stay here", "기록은 이 컴퓨터에", "記録はこのパソコンに", "日志留在本机"],
  step3Text: ["Prompts and code never leave your computer; only token totals are uploaded.", "프롬프트와 코드는 밖으로 나가지 않아요. 토큰 합계만 올라가요.", "プロンプトとコードは外に出ません。送られるのはトークンの合計だけです。", "提示词和代码不会离开你的电脑，只上传 Token 合计。"],
  rankPageTitle: ["AI token usage ranking – Token Monster", "AI 토큰 사용량 순위 – Token Monster", "AIトークン使用量ランキング – Token Monster", "AI Token 用量排行 – Token Monster"],
  rankPageDescription: ["Who used the most Claude Code, Codex and other AI coding tokens this month, with costs at API list prices.", "이번 달 Claude Code, Codex 등 AI 코딩 토큰을 가장 많이 쓴 사람들의 순위와 API 정가 환산 금액.", "今月Claude Code、Codexなどのコーディング用AIトークンをいちばん使った人のランキングとAPI定価換算額。", "本月 Claude Code、Codex 等 AI 编程 Token 用量最多的人，以及按 API 标价折算的金额。"],
  modelsPageTitle: ["Most used AI models – Token Monster", "가장 많이 쓴 AI 모델 순위 – Token Monster", "いちばん使われているAIモデル – Token Monster", "用量最多的 AI 模型 – Token Monster"],
  modelsPageDescription: ["Which AI models developers actually use most: tokens, people and API cost per model, from real usage of Claude Code, Codex and more.", "개발자들이 실제로 가장 많이 쓰는 AI 모델 순위. Claude Code, Codex 등의 실제 사용 기록으로 모델별 토큰, 사용자 수, API 환산 금액을 보여 줍니다.", "開発者が実際にいちばん使っているAIモデルのランキング。Claude Code、Codexなどの実際の利用記録から、モデル別のトークン、利用者数、API換算額を表示します。", "开发者实际用得最多的 AI 模型排行：根据 Claude Code、Codex 等的真实用量，展示各模型的 Token、使用人数和 API 折算金额。"],
  downloadPageTitle: ["Download Token Monster for Mac, Windows and Linux", "Token Monster 다운로드 – Mac, Windows, Linux", "Token Monsterをダウンロード – Mac、Windows、Linux", "下载 Token Monster – Mac、Windows、Linux"],
  navSkills: ["Skills", "스킬", "スキル", "技能"],
  skillsPageTitle: ["Trending AI agent skills on GitHub – Token Monster", "요즘 뜨는 AI 에이전트 스킬 – Token Monster", "GitHubで注目のAIエージェントスキル – Token Monster", "GitHub 热门 AI 智能体技能 – Token Monster"],
  skillsPageDescription: ["Agent skills for Claude Code, Codex and more, ranked by GitHub stars gained this week and month, by category, with promising new ones.", "Claude Code, Codex 등에서 쓰는 에이전트 스킬을 이번 주·이번 달 GitHub 스타 증가로 순위를 매기고, 분야별 흐름과 새로 뜨는 스킬을 보여 줍니다.", "Claude Code、Codexなどで使えるエージェントスキルを、今週・今月のGitHubスター増加で順位付けし、分野別の動きと注目の新作を紹介します。", "按本周和本月 GitHub Star 增长，为 Claude Code、Codex 等的智能体技能排名，并展示各类别趋势和新晋技能。"],
  skillsHeading: ["Agent skills", "요즘 뜨는", "注目の", "热门"],
  skillsEmphasis: ["people are starring", "에이전트 스킬", "エージェントスキル", "智能体技能"],
  skillsLead: ["{n} public skill repositories on GitHub, checked every day. Stars are counted from {first}.", "GitHub에 공개된 스킬 저장소 {n}개를 매일 확인해요. 스타 추이는 {first}부터 모으고 있어요.", "GitHubで公開されているスキルリポジトリ{n}個を毎日確認しています。スターの推移は{first}から集計しています。", "每天检查 GitHub 上 {n} 个公开技能仓库。Star 趋势从 {first} 开始统计。"],
  skillsWeek: ["This week", "이번 주", "今週", "本周"],
  skillsMonth: ["This month", "이번 달", "今月", "本月"],
  risingTitle: ["Rising fastest", "가장 많이 오른 스킬", "いちばん伸びたスキル", "增长最快"],
  risingSince: ["Stars gained over {n} days", "{n}일 동안 늘어난 스타", "{n}日間で増えたスター", "{n} 天内新增 Star"],
  risingPace: ["Stars a day since each was made, until a week of history is in", "추이가 쌓이기 전까지는 만든 날부터의 하루 평균 스타로 보여 줘요", "推移がたまるまでは、作成日からの1日平均スターで表示します", "在积累到足够历史之前，按创建以来的日均 Star 排序"],
  perDay: ["{n}/day", "하루 {n}", "1日 {n}", "每天 {n}"],
  categoriesTitle: ["By category", "분야별", "分野別", "按类别"],
  repos: ["{n} repos", "{n}개", "{n}件", "{n} 个"],
  freshTitle: ["New and promising", "새로 뜨는 스킬", "注目の新作", "新晋技能"],
  freshLead: ["Made in the last {n} days. Ranked by how fast they gain stars, whether curated lists picked them up, Hacker News and Reddit, and how many people follow the author.", "최근 {n}일 안에 만들어진 스킬이에요. 스타가 오르는 속도, 큐레이션 목록에 실렸는지, Hacker News·Reddit 반응, 만든 사람의 팔로워 수를 함께 봐요.", "過去{n}日以内に作られたスキルです。スターの伸び、キュレーションリストへの掲載、Hacker News・Redditの反応、作者のフォロワー数をあわせて見ています。", "最近 {n} 天内创建的技能。综合 Star 增速、是否被精选列表收录、Hacker News 和 Reddit 反响以及作者关注者数排序。"],
  inLists: ["In {n} curated lists", "큐레이션 목록 {n}곳", "キュレーション{n}件", "{n} 个精选列表"],
  hn: ["HN {n} points", "HN {n}점", "HN {n}点", "HN {n} 分"],
  reddit: ["Reddit {n} upvotes", "Reddit 추천 {n}", "Reddit {n}票", "Reddit {n} 赞"],
  followers: ["Author followed by {n}", "만든 사람 팔로워 {n}", "作者フォロワー {n}", "作者关注者 {n}"],
  madeOn: ["Made {date}", "{date} 공개", "{date} 公開", "{date} 发布"],
  topTitle: ["Most starred", "누적 스타 순위", "スター数ランキング", "Star 总数排行"],
  starsWord: ["stars", "스타", "スター", "Star"],
  skillsFine: ["Counted from public GitHub data only: repositories with skill topics, the ones curated skill lists link to, and new ones found by search. Repositories whose stars look bought (many stars, almost no forks) are left out. This site only reports stars; it does not review the skills.", "GitHub 공개 데이터만 사용해요. 스킬 토픽이 붙은 저장소, 스킬 큐레이션 목록에 실린 저장소, 검색으로 찾은 새 저장소를 모아요. 포크가 거의 없이 스타만 많은 저장소는 부풀려졌을 수 있어서 뺐어요. 스타 수만 보여 줄 뿐, 스킬의 품질을 검증하지는 않아요.", "GitHubの公開データのみを使います。スキルのトピックが付いたリポジトリ、キュレーションリストに載ったもの、検索で見つけた新作を集めています。フォークがほとんどないのにスターだけ多いものは除いています。スター数を示すだけで、スキルの品質は検証していません。", "仅使用 GitHub 公开数据：带技能主题的仓库、精选技能列表收录的仓库，以及搜索发现的新仓库。Fork 极少却 Star 很多的仓库可能存在刷量，已排除。本页只展示 Star，不评估技能质量。"],
  catAll: ["All", "전체", "すべて", "全部"],
  catDev: ["Coding", "개발", "開発", "开发"],
  catDesign: ["Design", "디자인", "デザイン", "设计"],
  catAgents: ["Agents & workflow", "에이전트·워크플로", "エージェント・ワークフロー", "智能体与工作流"],
  catProductivity: ["Productivity", "생산성", "生産性", "效率"],
  catMarketing: ["Marketing", "마케팅", "マーケティング", "营销"],
  catMedia: ["Media", "영상·이미지", "メディア", "媒体"],
  catData: ["Data & finance", "데이터·금융", "データ・金融", "数据与金融"],
  catScience: ["Science", "과학·연구", "科学・研究", "科学研究"],
  catSecurity: ["Security", "보안", "セキュリティ", "安全"],
  catCollection: ["Collections", "모음집", "コレクション", "合集"],
  catOther: ["General", "종합", "総合", "综合"],
  privacy: ["Privacy policy", "개인정보 처리방침", "プライバシーポリシー", "隐私政策"],
  release: ["Release notes", "릴리스 노트", "リリースノート", "版本说明"],
} as const;

export function siteText(locale: SiteLocale, key: keyof typeof SITE_COPY): string {
  return SITE_COPY[key][SITE_LOCALES.indexOf(locale)]!;
}
