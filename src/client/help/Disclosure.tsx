import { type ReactNode, useState } from 'react';

/** A heading that opens and closes what stands under it. Closed at first. */
export function Disclosure({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className='fold-section'>
      <h3>
        <button
          type='button'
          className='fold-head'
          aria-expanded={open}
          aria-controls='fold-content'
          onClick={() => setOpen(!open)}
        >
          <span className='fold-arrow' aria-hidden='true'>
            ▸
          </span>
          {title}
        </button>
      </h3>
      <div id='fold-content' hidden={!open}>
        {children}
      </div>
    </section>
  );
}
