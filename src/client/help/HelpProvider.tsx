import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { About, Explained } from '#src/client/help/about';
import { Disclosure } from '#src/client/help/Disclosure';
import { ResourceLegend } from '#src/client/help/ResourceLegend';
import { HELP, HELP_GROUPS, type HelpTopicId } from '#src/client/help/topics';
import { Modal } from '#src/client/Modal';

/** What the modal shows: one topic, or the list of all of them. */
export type HelpTarget = HelpTopicId | 'index';

/** What is known about the spot that was clicked. */
type Spot = {
  /** Lines above the rules on a general page. */
  detail?: string[];
  /** Makes the page one about this very thing, with the rules folded away. */
  about?: About;
};

type Page = Spot & { target: HelpTarget };

type OpenHelp = (target: HelpTarget, spot?: Spot) => void;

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

/** The rules of a topic: all of them on its general page, or without what was said already. */
function TopicBody({ topic, said = [] }: { topic: HelpTopicId; said?: Explained[] }) {
  return (
    <>
      {topic === 'supply' && <ResourceLegend />}
      {HELP[topic].body.filter(paragraph => !said.includes(paragraph)).map(paragraph => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </>
  );
}

function Related({
  topic,
  onOpen,
}: {
  topic: HelpTopicId;
  onOpen: (target: HelpTarget) => void;
}) {
  const { related } = HELP[topic];
  if (!related || related.length === 0) return null;
  return (
    <>
      <h3>相关</h3>
      <TopicLinks topics={related} onOpen={onOpen} />
    </>
  );
}

function Title({ title, english }: { title: string; english?: string }) {
  return (
    <h2 id='help-title'>
      {title}
      {english && <span className='help-english'>{english}</span>}
    </h2>
  );
}

function DetailBox({ head, lines }: { head?: string; lines?: string[] }) {
  if (!lines || lines.length === 0) return null;
  return (
    <div className='help-detail'>
      {head && <div className='help-detail-head'>{head}</div>}
      {lines.map((line, index) => (
        <div key={index}>{line}</div>
      ))}
    </div>
  );
}

type TopicProps = {
  topic: HelpTopicId;
  onOpen: (target: HelpTarget) => void;
};

/** A rule, opened by a question mark or a link: all of it at once. */
function TopicPage({ topic, detail, onOpen }: TopicProps & { detail?: string[] }) {
  const { title, english } = HELP[topic];
  return (
    <>
      <Title title={title} english={english} />
      <DetailBox head='你点的这一处' lines={detail} />
      <TopicBody topic={topic} />
      <Related topic={topic} onOpen={onOpen} />
    </>
  );
}

function Explanation({ part }: { part: Explained }) {
  if (typeof part === 'string') return <p>{part}</p>;
  return (
    <div className='explained'>
      <h4>{part.label}</h4>
      <p>{part.text}</p>
    </div>
  );
}

/** One thing on the table: what it is, how it stands now, and the rules only on request. */
function ThingPage({ topic, about, onOpen }: TopicProps & { about: About }) {
  const rule = HELP[topic];
  const { title, english, kind, explain, state } = about;
  return (
    <>
      <div className='help-kind'>{kind}</div>
      <Title
        title={title ?? rule.title}
        english={title ? english : rule.english}
      />
      {explain.map((part, index) => (
        <Explanation key={index} part={part} />
      ))}
      <DetailBox lines={state} />
      <Disclosure title={`通用规则：${rule.title}`}>
        <TopicBody topic={topic} said={explain} />
      </Disclosure>
      <Related topic={topic} onOpen={onOpen} />
    </>
  );
}

function PageContent({
  page,
  onOpen,
}: {
  page: Page;
  onOpen: (target: HelpTarget) => void;
}) {
  const { target, about, detail } = page;
  if (target === 'index') return <IndexPage onOpen={onOpen} />;
  return about ? (
    <ThingPage topic={target} about={about} onOpen={onOpen} />
  ) : (
    <TopicPage topic={target} detail={detail} onOpen={onOpen} />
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
  const scroller = useRef<HTMLDivElement>(null);
  const page = pages[pages.length - 1];
  // In braces: scrollTo can return a promise, which an effect must not.
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [pages.length]);

  return (
    <Modal
      className='help-modal'
      labelledBy='help-title'
      bar={
        pages.length > 1 && (
          <button className='small' onClick={onBack}>
            ← 返回
          </button>
        )
      }
      foot={
        page.target !== 'index' && (
          <div className='help-foot'>
            <button className='link' onClick={() => onOpen('index')}>
              全部规则
            </button>
          </div>
        )
      }
      onClose={onClose}
    >
      <div className='modal-body' ref={scroller}>
        <PageContent key={pages.length} page={page} onOpen={onOpen} />
      </div>
    </Modal>
  );
}

/** Holds the rules modal. Anything inside can open it with `useHelp`. */
export function HelpProvider({ children }: { children?: ReactNode }) {
  const [pages, setPages] = useState<Page[]>([]);
  const opener = useRef<Element | null>(null);

  const open: OpenHelp = (target, spot) => {
    opener.current = document.activeElement;
    setPages([{ target, ...spot }]);
  };
  const close = () => {
    setPages([]);
    if (opener.current instanceof HTMLElement) {
      opener.current.focus({ preventScroll: true });
    }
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
