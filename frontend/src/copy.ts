export type Language = 'zh' | 'en'
export const copy = {
  zh: {
    guide:'使用教程', faq:'常见问题', language:'语言', theme:'切换深浅色', menu:'打开导航',
    heading:'下载器', intro:'粘贴 X（Twitter）帖子链接，\n轻松保存 GIF 动图或 MP4 视频。',
    placeholder:'在这里粘贴 X 或 Twitter 帖子链接', paste:'粘贴', clear:'清空链接',
    submit:'解析链接', loading:'正在解析', exampleLead:'没有链接？', example:'试试示例',
    stepsTitle:'如何下载 GIF？',
    steps:[
      ['复制链接','打开含 GIF 的公开帖子，点击分享，选择「复制链接」。'],
      ['粘贴并解析','在上方粘贴链接，点击「解析链接」预览动图。'],
      ['下载动图','选择 GIF 或 MP4 格式，将动图保存到手机或电脑。'],
    ],
    questions:[
      ['支持哪些帖子链接？','支持 x.com 和 twitter.com 的公开帖子链接，包括带分享参数的链接。首版只识别帖子本身标为 GIF 的动图。普通视频、静态图片、私密或已删除的帖子无法下载。'],
      ['下载 GIF 和 MP4 有什么区别？','X 通常用 MP4 播放动图。MP4 直接保存视频文件，体积通常更小。GIF 会转换为循环播放的图片，更适合聊天和分享。转换需要一点时间，颜色和帧率可能与原视频不同。'],
      ['使用 GifDrop 需要登录或付费吗？','免费使用，无需注册或登录。为让更多人顺利下载，网站限制频繁请求和同时进行的转换。遇到繁忙提示时，请稍后重试。'],
      ['为什么链接解析或下载失败？','请确认帖子公开可见且包含 GIF。上游服务也可能暂时不可用。预览链接过期后可重新解析。原视频上限为 16 MiB，转换 GIF 支持最长 30 秒，输出上限为 32 MiB。'],
      ['网站会保存我的下载记录吗？','我们会将帖子编号发送给第三方服务 FxEmbed 查询媒体。媒体仅短暂缓存，转码临时文件会在处理后删除。GifDrop 不建立个人下载历史。请仅下载你拥有或获准使用的内容。'],
    ],
    note:'GifDrop 是独立工具，与 X 公司无关联。请仅下载你有权使用的内容。', privacy:'隐私说明',
    result:'动图预览', demo:'本站示例', original:'查看原帖', save:'下载', converting:'正在转换', downloading:'正在获取',
    close:'关闭结果', ready:'文件已准备好，若未自动下载，请点击保存。', saveAgain:'保存文件', cancel:'取消',
    retry:'重新解析', previewFail:'预览加载失败，请重新解析或直接下载。',
  },
  en: {
    guide:'How it works', faq:'FAQ', language:'Language', theme:'Switch theme', menu:'Open navigation',
    heading:'Downloader', intro:'Paste an X (Twitter) post link to save a GIF or MP4.',
    placeholder:'Paste an X or Twitter post link', paste:'Paste', clear:'Clear link',
    submit:'Get GIF', loading:'Loading', exampleLead:'No link?', example:'Try an example',
    stepsTitle:'How to download a GIF',
    steps:[
      ['Copy a link','Open a public post with a GIF on X. Tap Share, then Copy link.'],
      ['Paste and preview','Paste the link above and select Get GIF to preview the animation.'],
      ['Save your GIF','Choose GIF or MP4 to save the animation to your device.'],
    ],
    questions:[
      ['Which posts are supported?', 'Use a public x.com or twitter.com post link, including links with sharing parameters. Only GIFs attached to the post are supported. Photos, regular videos, private and deleted posts are excluded.'],
      ['What is the difference between GIF and MP4?', 'X usually serves animations as MP4 files. Save the MP4 directly for a smaller file, or convert it to a looping GIF for chats and sharing. Conversion takes a little time and may change colors and frame rate.'],
      ['Do I need an account or a subscription?', 'No. GifDrop is free to use without signing in. We limit repeated requests and simultaneous conversions. If the service is busy, try again later.'],
      ['Why did the download fail?', 'Check that the post is public and has a GIF. If a link expires, submit the post again. The provider may also be unavailable. Source files are limited to 16 MiB. GIF conversion supports up to 30 seconds and 32 MiB of output.'],
      ['Does GifDrop keep my download history?', 'We send the post ID to FxEmbed to find the media. We cache media briefly and delete temporary files after conversion. We do not keep a personal download history. Only download content you own or have permission to use.'],
    ],
    note:'GifDrop is independent of X. Only download content you have permission to use.', privacy:'Privacy',
    result:'Preview', demo:'Local example', original:'View post', save:'Save', converting:'Converting', downloading:'Fetching',
    close:'Close results', ready:'File ready. If your download didn’t start, save it here.', saveAgain:'Save file', cancel:'Cancel',
    retry:'Try again', previewFail:'Preview unavailable. Try the link again or download directly.',
  },
}

const messages: Record<string, [string, string]> = {
  INVALID_URL: ['请输入有效的 X 或 Twitter 帖子链接，例如 https://x.com/user/status/123。','Enter a valid post link, such as https://x.com/user/status/123.'],
  EMPTY: ['请先粘贴帖子链接。','Paste a post link first.'],
  NO_GIF: ['这条帖子没有 GIF 动图，请换一条含 GIF 的公开帖子。','No GIF was found. Try a public post that contains a GIF.'],
  UNAVAILABLE: ['帖子或动图无法访问，可能已删除或设为私密。','This post or GIF is unavailable. It may be private or deleted.'],
  UPSTREAM: ['暂时无法获取动图，请稍后重试。','The media provider is unavailable. Try again later.'],
  TIMEOUT: ['处理超时，请稍后再试。','The request timed out. Please retry.'],
  BUSY: ['当前下载任务较多，请稍后再试。','Too many active downloads. Try again shortly.'],
  EXPIRED: ['下载链接已过期，请重新解析。','This link expired. Submit the post again.'],
  RATE_LIMIT: ['请求过于频繁，请稍后重试。','Too many requests. Try again in a minute.'],
  TOO_LARGE: ['动图超过处理限制，请选择更短或更小的动图。','This animation exceeds our limits. Try a smaller file.'],
  CONVERSION_FAILED: ['GIF 转换失败，可以尝试下载 MP4。','Couldn’t convert this GIF. Try downloading the MP4.'],
  PASTE: ['无法读取剪贴板，请长按输入框或使用键盘粘贴。','Clipboard unavailable. Paste manually into the input.'],
  NETWORK: ['无法连接服务，请检查网络后重试。','Unable to connect. Check your connection and retry.'],
}
export function message(code: string, lang: Language) {
  const alias = code === 'CONVERTER_MISSING' ? 'CONVERSION_FAILED' : code === 'PROVIDER_BUSY' ? 'UPSTREAM' : code
  return (messages[alias] || messages.NETWORK)[lang === 'zh' ? 0 : 1]
}
