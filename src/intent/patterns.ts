import type { Intent } from './index.js'

// Ordered by specificity of the phrase, not by the label. Each pair covers
// equivalent constructions in the two languages, including mixed brand names.
type Rule = readonly [Exclude<Intent, 'Others'>, string, RegExp, RegExp]
export const patterns: readonly Rule[] = [
  // A request to write a review or calculate a payment is a task,
  // even when its object contains a strong commercial term.
  [
    'Tools',
    'direct_request',
    /^(?:(?:can|could|would|will) you (?:please )?|please |help me |i need (?:you )?to )?(?:draft|rewrite|generate|convert|summari[sz]e|translate|write|calculate|create(?! (?:an? )?(?:account|booking))|design|make(?! (?:an? )?(?:payment|booking|reservation|appointment))|edit|resize|compress|remove|turn .+ into)\b/,
    /^(?:请|請|能否|可以|你能|麻烦|帮我|幫我|给我|給我|为我)*(?:写(?!作)|生成(?!器)|制作|创建(?!账号|账户)|计算(?!器)|转换(?!器)|翻译|写一|写个|总结|去除|抠图|把.+(?:转成|转换|变成))/,
  ],
  [
    'Informational',
    'account_problem',
    /\b(?:login|log in|sign in|payment|checkout|download|subscription|booking) (?:keeps? )?(?:errors?|failed|fails?|failing|issues?|problems?|loop|broken|declined|trouble)\b|\b(?:reset|forgot|recover) (?:my )?password\b|\b(?:can['’]?t|cannot|unable to|trouble) (?:access|log[ -]?in|sign[ -]?in|pay|download|book)\b/,
    /(?:登录|登陆|支付|付款|下载|预约|订阅)(?:失败|报错|异常|不了|出错)|忘记密码|重置密码|无法(?:付款|支付|下载|预约)/,
  ],
  [
    'Navigational',
    'explicit_destination',
    /^(?:where (?:is|can i find)|take me to|show me|link to|open|find) (?:the )?.+\b(?:login|sign in|pricing page|dashboard|official site|official website|docs|support portal)\b/,
    /(?:官网|登录页|定价页|价格页|控制台)(?:面)?(?:在哪里|在哪|入口|地址|链接)|(?:打开|前往|访问|在哪|哪里能找到).*(?:官网|登录页|定价页|价格页|控制台)/,
  ],
  [
    'Informational',
    'troubleshooting',
    /\b(?:problems? with|troubleshoot(?:ing)?|not working|keeps? (?:breaking|failing|crashing)|can i (?:fix|repair)|can['’]?t (?:log in|sign in)|unable to (?:log in|sign in))\b/,
    /为什么|為什麼|怎么回事|故障|的问题|的問題|自己(?:修|维修)|无法登录|登录不了|不能登录|登不進/,
  ],
  [
    'Informational',
    'explanation',
    /^(?:why|what happens|how long|how often|how many|what does .+ mean|explain how|explain why)\b|^how (?:does|do)\b.*\b(?:work|mean)\b|\b(?:best (?:way|method|practice)s?|meaning|definition|difference between|pros and cons of using .+ to)\b/,
    /什么是|什麼是|是什么意思|是什麼意思|能持续多久|持续多长时间|之后会怎么样|多久|之后会发生|之後會發生|如何运作|怎么计费|如何收费|怎么收费|最佳方法|最好的方法/,
  ],
  [
    'Informational',
    'definition',
    /^(?:what (?:is|are) (?:an? )?(?:pricing|price|cost) (?:calculator|model|structure)|what (?:is|are) .+ (?:pricing|payment) (?:model|structure))\b/,
    /什么是|什麼是/,
  ],
  [
    'Informational',
    'mechanism',
    /^how (?:(?:does|do) .+ (?:calculate|determine|set) .+ prices?|(?:is|are) .+ (?:priced|billed|calculated))\b/,
    /计费方式是什么|收费规则是什么/,
  ],
  [
    'Commercial',
    'compare_prices',
    /^(?:which|what|who)\b.*\b(?:cheapest|cheaper|least expensive|lowest price|costs? (?:the )?least)\b|\b(?:cost per \w+|per \w+ cost|unit cost)\b(?! calculator)/,
    /哪(?:个|款|家|种|個|種).*(?:便宜|划算|最低)|每.+(?:成本|费用)多少/,
  ],
  [
    'Commercial',
    'selection',
    /\b(?:worth (?:it|buying|paying|the (?:price|money|cost)|[a-z]+ing)|legit(?:imate)?|scam|pros and cons|should i (?:buy|choose|use|subscribe|pay)|(?:can|could|would|do) you recommend|which .+ do you suggest|which .+ would you recommend|i (?:need|want) a recommendation|alternatives? to|similar to|(?:generator|editor|tools?|apps?|software|services?) like|better than|compared to|vs\.?|versus)\b|^(?:what|which)\b.*\b(?:best|better|most (?:affordable|realistic|reliable)|should i (?:get|pick|choose)|can i use (?:for|to)|should i use|is (?:completely |totally |unlimited )?free$|do you suggest)\b|^how (?:to|do i|can i|should i) (?:choose|compare|pick)\b/,
    /值得(?:买|買|购买|买吗|吗|嗎|入手|订阅|付费)|骗局|騙局|诈骗|靠谱吗|靠譜嗎|怎么样|怎麼樣|如何选|怎么选|如何比较|怎么比较|^比较|帮我比较|哪[个個款家种].*(?:好|强|強|推荐|值得|更适合)|是否值得|类似于|类似的工具|替代(?:品|方案)|优缺点|和.+比起来|和.+的比较/,
  ],
  [
    'Commercial',
    'cost_question',
    /^how much (?:is|are|would .+ cost|will .+ cost)\b|\bhow much\b.*\b(?:costs?|pay|charge)\b|\bwhat (?:is|are|does)\b.*\b(?:costs?|prices?|pricing|fees?)\b(?! (?:page|calculator|model|structure))|^what['’]s the price\b/,
    /多少钱|多少錢|(?:价格|價格|費用|费用|定价|收费)(?:是)?多少|要花多少/,
  ],
  [
    'Transactional',
    'payment',
    /\b(?:pay (?:for .+ )?(?:monthly|annually|in installments|per month)|monthly payments?|payment plan|discount code|coupon code|free trial signup)\b|^(?:can|could|how do) i pay\b/,
    /按月(?:支付|付|交|订阅)|月付|分期(?:付款|支付)|支付方式|付款方式|优惠码|折扣码/,
  ],
  [
    'Transactional',
    'purchase_or_booking',
    /^(?:(?:how|where) (?:to|(?:can|do|could) i) |(?:can|could) i |i (?:want|need) to |please )?(?:open (?:an? )?(?:\w+ ){0,3}account|create (?:an? )?account|make (?:an? )?(?:payment|booking|reservation|appointment)|buy|purchase|order|book(?! (?:reviews?|summary|generator|recommendations?|editor|cover|store|club|author|title|publishing|templates?)\b)|reserve|subscribe to|sign up for|hire|schedule|start (?:a |my )?.*free trial)\b|\b(?:book|schedule) .+ appointment\b/,
    /(?:如何|怎么|哪里|在哪|我要|可以)(?:去|在线)?(?:买|购买|購買|訂購|订购|预约|預約|订阅|付款)|预约(?!教程|指南)|預約|购买(?!教程|指南|建议)|購買|立即订阅|创建账号|开户|开始免费试用|下单|雇用/,
  ],
  [
    'Commercial',
    'recommendation',
    /(?:^|\b)(?:recommend (?:a|an|the|some|me) |which .+ would you (?:choose|pick)|is .+ any good)/,
    /帮我推荐|值得入手|好不好用/,
  ],
  [
    'Informational',
    'capability_question',
    /^(?:can|does|is|are) (?!you\b).+\b(?:generate|create|make|allow|support|available|possible)\b/,
    /^(?:能不能|可以|能否)(?!帮我|为我).+(?:吗|么)$|支持.+吗/,
  ],
  [
    'Informational',
    'learning',
    /\b(?:how[ -]to|tutorials?|step[ -]by[ -]step|guide)\b|^how (?:do|can|should|does)\b.*\b(?:use|make|build|create|install|fix|generate|download|set up|log in)\b|^(?:can .+|which .+)\b(?:gives?|supports?|allows?|lets?|has|offers?)\b/,
    /如何|怎么|怎麼|教程|指南|教学|入门教程|新手教程/,
  ],
  [
    'Commercial',
    'compare_offers',
    /\b(?:best|top|reviews?|compare|comparison|alternatives?|recommendations?|pros and cons|cheaper than)\b/,
    /推荐|推薦|比较|对比|對比|比較|评测|評測|评价|評價|口碑|替代|哪个好|哪个最好|哪款最好/,
  ],
  [
    'Informational',
    'beginner',
    /\bfor (?:a )?beginners?\b/,
    /适合初学者|新手入门|入门版教程|初学者|新手指南|新手用|适合新手|新手适用/,
  ],
  [
    'Tools',
    'task_tool',
    /\b(?:quote generator|pricing calculator|price calculator|cost calculator|price tracker|login page builder)\b(?!.*\b(?:pricing|near me)\b)/,
    /报价生成器|报价计算器|价格计算器|价格跟踪器|登录页生成器/,
  ],
  [
    'Transactional',
    'quote',
    /\b(?:free (?:.+ )?quote|get (?:a |an )?(?:free )?quote|request (?:a )?quote|instant quote)\b/,
    /免费.*报价|免費.*報價|获取报价|申请报价|询价/,
  ],
  [
    'Navigational',
    'destination',
    /\b(?:log[ -]?in|sign[ -]?in|official (?:(?:[a-z]+ ){0,2}(?:generator|editor|app|tool)|features|pricing|plans|(?:web)?site)|wikipedia|pricing page|dashboard|customer (?:service|support)|contact (?:us|page|info(?:rmation)?)|api docs|documentation|support portal)\b|\b(?:contact|support|docs|help center|homepage|official page)\s*$|^(?:contact|take me to|open(?! (?:source|now|late|near|on|a|an|my|file|account)\b))\s+\S+/,
    /定价页|价格页|官网|官網|官方网站|官方網站|联系方法|联系信息|登录|登入|联系方式|聯絡方式|联系客服|客服中心|控制台|开发文档|官方文档/,
  ],
  [
    'Transactional',
    'download',
    /\b(?:free download|download (?:apk|for)|app download)\b|^(?:(?:where )?can i |please )?download(?! (?:manager|speed|time|issues?|errors?))\b/,
    /免费下载|立即下载|在哪下载|哪里下载/,
  ],
  [
    'Transactional',
    'offer',
    /\b(?:near me|nearby|cheapest|for sale|checkout|buy now|order online|suppliers?|wholesale|discounts?|deals?)\b/,
    /附近|靠近我|离我最近|最便宜/,
  ],
  [
    'Transactional',
    'generic_pricing',
    /^(?:\S+ )?pricing(?: 20\d\d)?$/,
    /^[a-z\d.-]+\s*(?:定价|定價|报价|報價)$/,
  ],
  [
    'Informational',
    'capability',
    /^(?:what is|what are|is .+ free|can ai)\b|\b(?:latest version|discontinued|history of)\b/,
    /是什么|是什麼|是否支持|支持.*吗/,
  ],
]

// These are defaults for offline reports. Leave them out of fixedIntents:
// a named product, a category and a task can share the same head noun.
export const hints: readonly Rule[] = [
  [
    'Navigational',
    'product_pricing',
    /^(?!(?:free|online|best|cheap|ai|video|text|image|photo|custom|business|enterprise|small|average|what|how|why|where|is|can|which|compare|new|open|generative)\b)[\w.-]+ (?:ai |cloud |pro ).+ (?:pricing|price list)(?: 20\d\d)?$/,
    /^[a-z][\w.-]+\s*(?:ai|云).+(?:定价|价格表)(?:\s*20\d\d)?$/,
  ],
  [
    'Transactional',
    'pricing',
    /\b(?:pricing|price list)\b/,
    /定价|定價|报价|報價|价格表|價目表|价格|價格/,
  ],
  [
    'Informational',
    'possible_capability',
    /^(?:how do|how can|which .+ can|is there|are there|can i|what .+ can)\b/,
    /可以.*吗|能不能|能.*吗/,
  ],
  [
    'Tools',
    'conversion',
    /\b(?:(?:text|image|photo|url|pdf|word|jpg|png|mp4)[ -]to[ -](?:video|animation|text|pdf|word|jpg|png|mp3)|video from (?:text|image|url)|ai that (?:makes|creates|generates))\b/,
    /文生视频|图生视频|图片转|文字转|转视频|转成|转为/,
  ],
  [
    'Tools',
    'tool_name',
    /\b(?:calculators?|checkers?|finders?|converters?|estimators?|removers?|locators?|generators?|makers?|creators?|builders?|editors?|templates?|trackers?|maps?)\b/,
    /生成器|计算器|計算器|转换器|轉換器|编辑器|在线工具|線上工具|检测器/,
  ],
]
