import type { FC } from 'react';
import { cn } from '@lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@react/ui/select';
import { Toaster } from '@react/ui/sonner';
import copyToClipboard from 'copy-to-clipboard';
import { Check, Clipboard } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import styles from './index.module.css';

const charSets = [
  {
    category: '文字',
    sets: [
      { content: ['0123456789'], name: '数字' },
      { content: ['abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], name: '字母' },
    ],
  },
  {
    category: '编程',
    sets: [
      { content: ['++ -- /= && || ||='], name: 'Arithmetics' },
      { content: ['-> => :: __'], name: 'Scope' },
      { content: ['== === != =/= != !=='], name: 'Equality' },
      { content: ['<= >= <=>'], name: 'Comparisons' },
      { content: ['/* */ // ///'], name: 'Comment' },
      { content: ['\\n \\\\'], name: 'Escaped Chars' },
      { content: ['<< <<< <<= >> >>> >>= |= ^='], name: 'Bit Operations' },
      { content: ['0xFF 1920x1080'], name: 'Hexadecimal Ex' },
      { content: ['</ <!-- </> --> /> www'], name: 'HTML' },
      {
        content: [
          '# ## ### #### ##### ######',
          '- -- --- ---- ----- ------',
          '= == === ==== ===== ======',
          '|-|--|---|----|-----|------|',
        ],
        name: 'Markdown',
      },
      { content: ['<> <~>'], name: 'Java' },
      { content: ['=!= =:= ::: <:<'], name: 'Scala' },
      { content: ['#{ #( #_ #_( #? #: .- ;; ~@'], name: 'Clojure' },
      { content: ['<- -> #{} |> <>'], name: 'Elixir' },
      {
        content: [
          '=>> =<< >=> <=< =>= =<=',
          '<$ <$> $> <+ <+> +> <* <*> *>',
          '<> <|> .= #= +++ *** :>: :<:',
        ],
        name: 'Haskell',
      },
      { content: ['<||| <|| <| |> ||> |||>', '<- {[| |] ~- ~~ %%'], name: 'F#' },
      { content: ['/\\ \\/ -| _|_ |- ||- |= ||='], name: 'Logic' },
      {
        content: [
          '?? ?. .. ... =~ !~ ..< !! ..=',
          ':> :< >: <: ::> ::< >:: <::',
          '{| |} #[ ]# ::= #! #=',
        ],
        name: 'Other',
      },
    ],
  },
];

const firaFeatures = [
  {
    features: [
      { text: 'a', values: ['unset', 'cv01'] },
      { text: 'g', values: ['unset', 'cv02'] },
      { text: 'i', values: ['unset', 'cv03', 'cv04', 'cv05', 'cv06'] },
      { text: 'l', values: ['unset', 'cv07', 'cv08', 'cv09', 'cv10'] },
      { text: 'r', values: ['unset', 'ss01'] },
      { text: '0', values: ['unset', 'zero', 'cv11', 'cv12', 'cv13'] },
      { long: true, text: '4679', values: ['unset', 'onum'] },
      { text: '~', values: ['unset', 'cv17'] },
      { text: '@', values: ['unset', 'ss05'] },
      { text: '$', values: ['unset', 'ss04'] },
      { text: '%', values: ['unset', 'cv18'] },
      { text: '&', values: ['unset', 'ss03'] },
      { text: '*', values: ['unset', 'cv15', 'cv16'] },
      { text: '()', values: ['unset', 'cv31'] },
      { text: '{}', values: ['unset', 'cv29'] },
      { text: '|', values: ['unset', 'cv30'] },
    ],
    group: '字符变体',
    needLigatures: false,
  },
  {
    features: [
      { long: true, text: '<= >=', values: ['unset', 'ss02'] },
      { text: '<=', values: ['unset', 'cv19', 'cv20'] },
      { text: '>=', values: ['unset', 'cv23'] },
      { text: '=<', values: ['unset', 'cv21', 'cv22'] },
      { long: true, text: '== === != !==', values: ['unset', 'ss08'] },
      { text: '/=', values: ['unset', 'cv24'] },
      { long: true, text: '>>= <<= ||= |=', values: ['unset', 'ss09'] },
      { text: '.-', values: ['unset', 'cv25'] },
      { text: ':-', values: ['unset', 'cv26'] },
      { text: '.=', values: ['unset', 'cv32'] },
      { text: '[]', values: ['unset', 'cv27'] },
      { long: true, text: '{. .}', values: ['unset', 'cv28'] },
      { text: '\\\\', values: ['unset', 'ss06'] },
      { long: true, text: '=~ !~', values: ['unset', 'ss07'] },
      { long: true, text: 'Fl Tl fi fj fl ft', values: ['unset', 'ss10'] },
    ],
    group: '连字特性变体',
    needLigatures: true,
  },
];

// OpenType character variants and stylistic sets are specific to each font.
const fontFeatures = {
  'Cascadia Code': [
    {
      features: [{ text: '0', values: ['unset', 'zero', 'ss19'] }],
      group: '字符变体',
      needLigatures: false,
    },
    {
      features: [{ text: '~=', values: ['unset', 'ss02'] }],
      group: '连字特性变体',
      needLigatures: true,
    },
  ],
  'Fira Code': firaFeatures,
  'Maple Mono': [
    {
      features: [
        { text: '0', values: ['unset', 'zero'] },
        { text: 'Q', values: ['unset', 'cv01'] },
        { text: 'a', values: ['unset', 'cv02'] },
        { text: 'i', values: ['unset', 'cv03', 'cv06'] },
        { text: '1l', values: ['unset', 'cv04'] },
        { text: 'g', values: ['unset', 'cv05'] },
        { text: 'J', values: ['unset', 'cv07'] },
        { text: 'r', values: ['unset', 'cv08'] },
        { text: '7', values: ['unset', 'cv09'] },
        { text: 'zZ', values: ['unset', 'cv10'] },
        { text: 'f', values: ['unset', 'cv11'] },
        { text: ',;', values: ['unset', 'cv61'] },
        { text: '?', values: ['unset', 'cv62'] },
        { text: '&', values: ['unset', 'cv65'] },
      ],
      group: '字符变体',
      needLigatures: false,
    },
    {
      features: [
        { text: '== !=', values: ['unset', 'ss01'] },
        { text: '<= >=', values: ['unset', 'ss02', 'cv63', 'cv64'] },
        { text: '__', values: ['unset', 'ss04'] },
        { text: '>>', values: ['unset', 'ss07'] },
        { text: '>>=', values: ['unset', 'ss08'] },
        { text: '~=', values: ['unset', 'ss09'] },
        { text: '=~ !~', values: ['unset', 'ss10'] },
        { text: '/= |=', values: ['unset', 'ss11'] },
        { text: '<| |>', values: ['unset', 'cv66'] },
      ],
      group: '连字特性变体',
      needLigatures: true,
    },
  ],
} satisfies Record<string, typeof firaFeatures>;

type FontName = keyof typeof fontFeatures;

const arrows = [
  {
    contents: [
      '-> ->> >- >>- |- ||- ->- ->>-',
      '=> =>> >= >>= |= ||= =>= =>>=',
      '>>-> >>=> |-> |=> ~> ~~> //=>',
    ],
    title: '右箭头',
  },
  {
    contents: [
      '<- <<- -< -<< -| -|| -<- -<<-',
      '<= <<= =< =<< =| =|| =<= =<<=',
      '<-<< <=<< <-| <=| <~ <~~ <=//',
    ],
    title: '左箭头',
  },
  {
    contents: ['<-> <<=>> |-|-| |=|=| /=/ <~>'],
    title: '双向箭头',
  },
];

const arrowConbine = [
  {
    char: '-',
    title: '单线箭头',
    variant: ['-', '<', '<<', '>', '>>', '|', '||'],
  },
  {
    char: '=',
    title: '双线箭头',
    variant: ['=', '<', '<<', '>', '>>', '|', '||', '/', '//', ':', '!'],
  },
];

type LigaturesType = 'none' | 'normal';
interface LigaturesOptionType { value: LigaturesType; label: string }

const ligaturesOptions: LigaturesOptionType[] = [
  { label: '开启', value: 'normal' },
  { label: '关闭', value: 'none' },
];

const Font: FC = () => {
  const [font, setFont] = useState<FontName>('Fira Code');
  const [ligatures, setLigatures] = useState<LigaturesType>('normal');
  const [selections, setSelections] = useState<Record<string, string>>({});
  const groups: typeof firaFeatures = fontFeatures[font];
  const visibleGroups = groups.filter(group => !group.needLigatures || ligatures === 'normal');
  const feature = visibleGroups
    .flatMap(group => group.features.map(({ text }) => selections[font + text]))
    .filter(value => value && value !== 'unset')
    .map(value => `'${value}'`)
    .join(', ');
  const fontFamily = `'Demo ${font}', monospace`;
  const previewStyle = { fontFamily, fontFeatureSettings: feature, fontVariantLigatures: ligatures };
  const css = [
    `font-family: '${font}', monospace;`,
    `font-variant-ligatures: ${ligatures};`,
    `font-feature-settings: ${feature || 'unset'};`,
  ];

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied)
      return;
    const timer = window.setTimeout(setCopied, 1800, false);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function copy() {
    if (copyToClipboard(css.join('\n'))) {
      setCopied(true);
      toast.success('复制成功');
    }
  }

  return (
    <>
      <div className="colorModeTransition daisy-mockup-window mt-20 border border-gray/40 bg-gray/10 text-secondary-foreground">
        <div className="text colorModeTransition bg-bg px-4 py-10">
          <div className={cn(styles.box, 'mb-8')}>
            <h3 className={cn(styles.title, 'colorModeTransition')}>控制：</h3>
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-secondary-foreground/80">编程字体</span>
              <Select value={font} onValueChange={value => setFont(value as FontName)}>
                <SelectTrigger aria-label="编程字体" className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(fontFeatures).map(name => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="colorModeTransition mb-1 mt-2 text-secondary-foreground/80">
                连字特性
              </span>
              <Select value={ligatures} onValueChange={value => setLigatures(value as LigaturesType)}>
                <SelectTrigger aria-label="连字特性" className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ligaturesOptions.map(option => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="my-4 break-words rounded-md bg-gray/10 p-3 text-lg" style={previewStyle}>
              {'0O 1il a g Q  -> => <= >= == === != !== ~='}
            </div>
            {visibleGroups.map(({ features, group }) => (
              <div key={group}>
                <h4 className="colorModeTransition mb-1 mt-2 text-secondary-foreground/80">
                  {group}
                </h4>
                <div className="flex flex-wrap">
                  {features.map(({ long, text, values }) => (
                    <Select
                      key={group + text}
                      value={selections[font + text] ?? 'unset'}
                      onValueChange={value => setSelections(prev => ({ ...prev, [font + text]: value }))}
                    >
                      <SelectTrigger aria-label={group + text} className={cn('m-2', long ? 'w-56' : 'w-24')}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {values.map(value => (
                          <SelectItem key={value} value={value}>
                            <span
                              style={{
                                fontFamily,
                                fontFeatureSettings: value !== 'unset' ? `'${value}'` : 'unset',
                              }}
                            >
                              {text}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className={cn(styles.box, 'mb-8')}>
            <h3 className={cn(styles.title, 'colorModeTransition')}>预览：</h3>
            <div>
              {charSets.map(({ category, sets }) => (
                <div key={category}>
                  <h4 className="mb-1 mt-2">{category}</h4>
                  <div className="flex flex-wrap">
                    {sets.map(({ content, name }) => (
                      <div
                        key={name}
                        className="mt-2 flex w-full flex-col text-sm leading-6 sm:flex-row sm:pl-4"
                      >
                        <div className="w-36 shrink-0">{name}</div>
                        <div
                          className="colorModeTransition min-w-0 break-words text-secondary-foreground/80"
                          style={previewStyle}
                        >
                          {content.map(str => (
                            <div key={str}>{str}</div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={cn(styles.box)}>
            <h3 className={cn(styles.title, 'colorModeTransition')}>箭头：</h3>
            <div className="flex flex-wrap">
              <div className="mb-4 w-full sm:pl-4">
                {arrows.map(({ contents, title }) => (
                  <div key={title}>
                    <h4>{title}</h4>
                    {contents.map(content => (
                      <div
                        key={content}
                        className="colorModeTransition break-words text-sm text-secondary-foreground/80"
                        style={{ fontFamily }}
                      >
                        <div style={{ fontVariantLigatures: 'normal' }}>{content}</div>
                        <div className="opacity-40" style={{ fontVariantLigatures: 'none' }}>
                          {content}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {arrowConbine.map(({ char, title, variant }) => (
                <div key={title} className="w-1/2 sm:pl-4">
                  <h4>{title}</h4>
                  {variant.map(v => (
                    <div
                      key={`${title}${v}`}
                      className="colorModeTransition break-words text-sm text-secondary-foreground/80"
                      style={{ fontFamily }}
                    >
                      <div style={{ fontVariantLigatures: 'normal' }}>
                        {[0, 1, 2]
                          .map((i) => {
                            const template = [char, char, char];
                            template.splice(i, 1, v);
                            return template.join('');
                          })
                          .join('')}
                      </div>
                      <div className="opacity-40" style={{ fontVariantLigatures: 'none' }}>
                        {[0, 1, 2]
                          .map((i) => {
                            const template = [char, char, char];
                            template.splice(i, 1, v);
                            return template.join('');
                          })
                          .join('')}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="colorModeTransition daisy-mockup-code relative mt-10 overflow-visible border border-gray/40 bg-gray/10 text-secondary-foreground">
        {css.map((line, index) => (
          <pre key={line} className="flex w-full whitespace-pre-wrap pr-3 before:shrink-0" data-prefix={index + 1}>
            <code className="min-w-0 wrap-anywhere">{line}</code>
          </pre>
        ))}
        <button
          aria-label="复制代码"
          className={cn(
            'absolute right-2 top-1 flex h-11 min-w-19 cursor-pointer items-center justify-center gap-1.5',
            'rounded-lg font-sans text-xs transition-colors hover:bg-foreground/5 hover:text-foreground',
            'focus-visible:outline-2 focus-visible:outline-accent-foreground',
            copied ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground',
          )}
          onClick={copy}
          title="复制代码"
          type="button"
        >
          {copied ? <Check aria-hidden size={15} /> : <Clipboard aria-hidden size={15} strokeWidth={1.6} />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      {createPortal(<Toaster position="top-right" />, document.body)}
    </>
  );
};

export default Font;
