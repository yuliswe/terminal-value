import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { HELP, HELP_GROUPS, type HelpTopicId } from '#src/client/help/topics';

/** What the modal shows: one topic, or the list of all of them. */
export type HelpTarget = HelpTopicId | 'index';

/** `detail` is about the thing that was clicked, such as this card's numbers. */
type Page = { target: HelpTarget; detail?: string[] };

type OpenHelp = (target: HelpTarget, detail?: string[]) => void;

const HelpContext = createContext<OpenHelp>(() => undefined);

export function useHelp(): OpenHelp {
  return useContext(HelpContext);
}

function TopicLinks({
  topics,
  onOpen,
}: {
  topics: HelpTopicId[];
  onOpen: (target: HelpTarget) => void;
}) {
  return (
    <div className='help-links'>
      {topics.map(topic => (
        <button key={topic} className='small' onClick={() => onOpen(topic)}>
          {HELP[topic].title}
        </button>
      ))}
    </div>
  );
}

function IndexPage({ onOpen }: { onOpen: (target: HelpTarget) => void }) {
  return (
    <>
      <h2 id='help-title'>规则说明</h2>
      <p className='muted'>
        点一个词看它的规则。游戏里带虚线的词、牌上的数字和标签也都可以直接点。
      </p>
      {HELP_GROUPS.map(group => (
        <section key={group.title}>
          <h3>{group.title}</h3>
          <TopicLinks topics={group.topics} onOpen={onOpen} />
        </section>
      ))}
    </>
  );
}

function TopicPage({
  topic,
  detail,
  onOpen,
}: {
  topic: HelpTopicId;
  detail?: string[];
  onOpen: (target: HelpTarget) => void;
}) {
  const { title, english, body, related } = HELP[topic];
  return (
    <>
      <h2 id='help-title'>
        {title}
        {english && <span className='help-english'>{english}</span>}
      </h2>
      {detail && detail.length > 0 && (
        <div className='help-detail'>
          <div className='help-detail-head'>你点的这一处</div>
          {detail.map(line => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}
      {body.map(paragraph => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {related && related.length > 0 && (
        <>
          <h3>相关</h3>
          <TopicLinks topics={related} onOpen={onOpen} />
        </>
      )}
    </>
  );
}

function HelpModal({
  pages,
  onOpen,
  onBack,
  onClose,
}: {
  pages: Page[];
  onOpen: (target: HelpTarget) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const page = pages[pages.length - 1];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    closeButton.current?.focus();
    scroller.current?.scrollTo(0, 0);
  }, [pages.length]);

  return (
    <div
      className='help-backdrop'
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className='help-modal'
        role='dialog'
        aria-modal='true'
        aria-labelledby='help-title'
      >
        <div className='help-bar'>
          {pages.length > 1 ? (
            <button className='small' onClick={onBack}>
              ← 返回
            </button>
          ) : (
            <span />
          )}
          <button
            ref={closeButton}
            className='small help-close'
            onClick={onClose}
          >
            关闭
          </button>
        </div>
        <div className='help-body' ref={scroller}>
          {page.target === 'index' ? (
            <IndexPage onOpen={onOpen} />
          ) : (
            <TopicPage
              topic={page.target}
              detail={page.detail}
              onOpen={onOpen}
            />
          )}
        </div>
        {page.target !== 'index' && (
          <div className='help-foot'>
            <button className='link' onClick={() => onOpen('index')}>
              全部规则
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Holds the rules modal. Anything inside can open it with `useHelp`. */
export function HelpProvider({ children }: { children?: ReactNode }) {
  const [pages, setPages] = useState<Page[]>([]);
  const opener = useRef<Element | null>(null);

  const open: OpenHelp = (target, detail) => {
    opener.current = document.activeElement;
    setPages([{ target, detail }]);
  };
  const close = () => {
    setPages([]);
    if (opener.current instanceof HTMLElement) opener.current.focus();
  };

  return (
    <HelpContext.Provider value={open}>
      {children}
      {pages.length > 0 && (
        <HelpModal
          pages={pages}
          onOpen={target => setPages([...pages, { target }])}
          onBack={() => setPages(pages.slice(0, -1))}
          onClose={close}
        />
      )}
    </HelpContext.Provider>
  );
}
