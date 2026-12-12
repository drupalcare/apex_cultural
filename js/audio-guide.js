/**
 * @file
 * APEX Cultural: "Audio guide", a story read aloud by the device, by chapter.
 *
 * On a full story page (body.apex-article-page) this adds, right before the
 * story (article.node--type-apex-article), a Listen/Pause button, a Stop
 * button, a list of chapters made from the story's visible h2 headings and
 * a status line. Listen reads the story from the start; choosing a chapter
 * reads from that heading on. The chapter being read is marked with
 * aria-current in the list.
 *
 * The browser's own speech engine (speechSynthesis) does the reading; nothing
 * is sent to a server and nothing is saved. The story text is read in short
 * pieces, one per heading, paragraph, list item or quote, from innerText, so
 * hidden content is skipped. Nothing is added or changed inside the story
 * markup (Paragraphs Bundles): the controls sit outside it.
 *
 * Progressive enhancement: without JavaScript, without speechSynthesis or
 * without the story element, nothing is added and the page is as before.
 * Reading never starts on its own; screen-reader users keep their own reader.
 *
 * Speech mechanics follow apex_nonprofit/js/listen.js.
 *
 * @requires core/drupal
 * @requires core/once
 */

(function (Drupal, once) {
  /**
   * Longest piece handed to the speech engine at once, in characters.
   *
   * Some engines stop a long utterance part way through, so long paragraphs
   * are split at sentence ends, then at commas, then at spaces.
   *
   * @constant {number}
   */
  const MAX_CHUNK = 220;

  /**
   * The story elements read as one block each.
   *
   * Generic HTML only, never Paragraphs Bundles or VVJ classes.
   *
   * @constant {string}
   */
  const BLOCKS = 'h2, h3, h4, h5, h6, p, li, blockquote, figcaption, dt, dd';

  /**
   * Splits one line of text into pieces no longer than MAX_CHUNK.
   *
   * @param {string} text
   *   One line, whitespace already collapsed.
   *
   * @return {string[]}
   *   The pieces, in reading order.
   */
  function splitLong(text) {
    if (text.length <= MAX_CHUNK) {
      return [text];
    }
    const pieces = [];
    let rest = text;
    while (rest.length > MAX_CHUNK) {
      const head = rest.slice(0, MAX_CHUNK);
      let cut = Math.max(
        head.lastIndexOf('. '),
        head.lastIndexOf('! '),
        head.lastIndexOf('? '),
      );
      if (cut < MAX_CHUNK / 3) {
        cut = Math.max(head.lastIndexOf(', '), head.lastIndexOf('; '));
      }
      if (cut < MAX_CHUNK / 3) {
        cut = head.lastIndexOf(' ');
      }
      if (cut <= 0) {
        cut = MAX_CHUNK - 1;
      }
      pieces.push(rest.slice(0, cut + 1).trim());
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) {
      pieces.push(rest);
    }
    return pieces;
  }

  /**
   * Returns the visible text of an element as cleaned lines.
   *
   * @param {HTMLElement} el
   *   The element.
   *
   * @return {string[]}
   *   Its non-empty lines, whitespace collapsed. Empty when hidden.
   */
  function linesOf(el) {
    if (el.closest('.visually-hidden, [hidden], [aria-hidden="true"]')) {
      return [];
    }
    // innerText breaks lines between block elements and leaves out content
    // that is not rendered.
    return (el.innerText || '')
      .split(/\n+/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  /**
   * Collects the story's reading queue at the moment reading starts.
   *
   * @param {HTMLElement} story
   *   The story element.
   * @param {HTMLElement[]} chapters
   *   The chapter headings, in document order.
   *
   * @return {{queue: Array, starts: number[]}}
   *   queue: the pieces in reading order, each {text, pos, chapter}, where pos
   *   is the block's place in the story and chapter the index of the chapter
   *   it belongs to (-1 before the first chapter). starts: each chapter
   *   heading's place in the story (-1 when it is no longer there).
   */
  function collectQueue(story, chapters) {
    // Document order of every element in the story, for "comes after".
    const order = new Map();
    story.querySelectorAll('*').forEach((el, i) => order.set(el, i));
    const starts = chapters.map((h) => (order.has(h) ? order.get(h) : -1));
    const queue = [];
    let chapter = -1;
    story.querySelectorAll(BLOCKS).forEach((el) => {
      // A block inside another block (a paragraph in a quote or list item)
      // is read with its parent.
      const parent = el.parentElement && el.parentElement.closest(BLOCKS);
      if (parent && story.contains(parent)) {
        return;
      }
      const pos = order.get(el);
      while (
        chapter + 1 < starts.length &&
        starts[chapter + 1] >= 0 &&
        starts[chapter + 1] <= pos
      ) {
        chapter += 1;
      }
      linesOf(el)
        .flatMap(splitLong)
        .forEach((text) => queue.push({ text, pos, chapter }));
    });
    return { queue, starts };
  }

  /**
   * Adds the audio guide before a story.
   *
   * @type {Drupal~behavior}
   *
   * @prop {Drupal~behaviorAttach} attach
   *   Builds the guide once per story, only when the browser can speak.
   */
  Drupal.behaviors.apexCulturalAudioGuide = {
    attach(context) {
      if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) {
        return;
      }
      once(
        'apex-cultural-audio-guide',
        'body.apex-article-page article.node--type-apex-article.node--view-mode-full',
        context,
      ).forEach((story) => {
        const synth = window.speechSynthesis;
        const lang = document.documentElement.lang || '';
        const uid = `apex-cultural-audio-guide-${Math.random().toString(36).slice(2, 8)}`;

        // Chapters: the story's own visible h2 headings, in order.
        const chapters = Array.from(story.querySelectorAll('h2')).filter(
          (h) => linesOf(h).length > 0,
        );

        const guide = document.createElement('div');
        guide.className = 'apex-cultural-audio-guide';
        guide.setAttribute('role', 'group');
        guide.setAttribute('aria-labelledby', `${uid}-label`);

        const label = document.createElement('p');
        label.className = 'apex-cultural-audio-guide__label';
        label.id = `${uid}-label`;
        label.textContent = Drupal.t('Audio guide');

        const controls = document.createElement('div');
        controls.className = 'apex-cultural-audio-guide__controls';

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'apex-cultural-audio-guide__toggle';

        const stop = document.createElement('button');
        stop.type = 'button';
        stop.className = 'apex-cultural-audio-guide__stop';
        stop.textContent = Drupal.t('Stop');
        stop.hidden = true;

        controls.append(toggle, stop);
        guide.append(label, controls);

        const chapterButtons = [];
        if (chapters.length) {
          const listLabel = document.createElement('p');
          listLabel.className = 'apex-cultural-audio-guide__chapters-label';
          listLabel.id = `${uid}-chapters`;
          listLabel.textContent = Drupal.t('Chapters');

          const list = document.createElement('ol');
          list.className = 'apex-cultural-audio-guide__chapters';
          list.setAttribute('aria-labelledby', `${uid}-chapters`);

          chapters.forEach((heading) => {
            const item = document.createElement('li');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'apex-cultural-audio-guide__chapter';
            button.textContent = linesOf(heading).join(' ');
            item.append(button);
            list.append(item);
            chapterButtons.push(button);
          });
          guide.append(listLabel, list);
        }

        const status = document.createElement('p');
        status.className = 'apex-cultural-audio-guide__status';
        status.setAttribute('role', 'status');
        guide.append(status);

        story.before(guide);

        // 'idle', 'playing' or 'paused'.
        let state = 'idle';
        // Bumped on every start and stop, so the end event of a cancelled
        // utterance never moves reading on.
        let run = 0;
        // The chapter marked as current, -1 for none.
        let current = -1;

        function chapterName(index) {
          return chapterButtons[index] ? chapterButtons[index].textContent : '';
        }

        function markChapter(index) {
          if (index === current) {
            return;
          }
          current = index;
          chapterButtons.forEach((button, i) => {
            if (i === index) {
              button.setAttribute('aria-current', 'true');
            } else {
              button.removeAttribute('aria-current');
            }
          });
          if (state === 'playing') {
            status.textContent =
              index >= 0
                ? Drupal.t('Reading: !chapter', {
                    '!chapter': chapterName(index),
                  })
                : Drupal.t('Reading from the start');
          }
        }

        function showState(next) {
          state = next;
          if (state === 'idle') {
            toggle.textContent = Drupal.t('Listen');
            // Keep keyboard focus on a visible control.
            const hadFocus = document.activeElement === stop;
            stop.hidden = true;
            if (hadFocus) {
              toggle.focus();
            }
            return;
          }
          toggle.textContent =
            state === 'paused' ? Drupal.t('Resume') : Drupal.t('Pause');
          stop.hidden = false;
        }

        function finish(message) {
          run += 1;
          synth.cancel();
          showState('idle');
          markChapter(-1);
          status.textContent = message;
        }

        function speak(queue, index, thisRun) {
          if (thisRun !== run) {
            return;
          }
          if (index >= queue.length) {
            finish(Drupal.t('Finished'));
            return;
          }
          markChapter(queue[index].chapter);
          const utterance = new window.SpeechSynthesisUtterance(
            queue[index].text,
          );
          if (lang) {
            utterance.lang = lang;
          }
          utterance.onend = () => speak(queue, index + 1, thisRun);
          utterance.onerror = (event) => {
            if (thisRun !== run) {
              return;
            }
            if (event.error === 'interrupted' || event.error === 'canceled') {
              return;
            }
            finish(Drupal.t('Reading stopped'));
          };
          synth.speak(utterance);
        }

        // Starts reading at a chapter, or from the start when index is -1.
        function start(index) {
          const { queue, starts } = collectQueue(story, chapters);
          let first = 0;
          if (index >= 0) {
            first =
              starts[index] < 0
                ? -1
                : queue.findIndex((piece) => piece.pos >= starts[index]);
          }
          if (!queue.length || first < 0) {
            return;
          }
          run += 1;
          synth.cancel();
          showState('playing');
          // Force the status line to name where reading starts.
          current = -2;
          speak(queue, first, run);
        }

        toggle.addEventListener('click', () => {
          if (state === 'idle') {
            start(-1);
          } else if (state === 'playing') {
            synth.pause();
            showState('paused');
            status.textContent = Drupal.t('Paused');
          } else {
            synth.resume();
            showState('playing');
            status.textContent =
              current >= 0
                ? Drupal.t('Reading: !chapter', {
                    '!chapter': chapterName(current),
                  })
                : Drupal.t('Reading from the start');
          }
        });

        chapterButtons.forEach((button, index) => {
          button.addEventListener('click', () => start(index));
        });

        stop.addEventListener('click', () => finish(Drupal.t('Stopped')));

        // Leaving the page (or putting it in the back/forward cache) stops
        // the voice.
        window.addEventListener('pagehide', () => {
          if (state !== 'idle') {
            finish('');
          }
        });

        showState('idle');
      });
    },
  };
})(Drupal, once);
