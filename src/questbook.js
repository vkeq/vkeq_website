import { t } from './i18n.js';
import { iconHTML } from './icons.js';
import { sfx } from './audio.js';
import { esc, openPanel, panel } from './ui.js';
import { listed } from './quests/index.js';

// What one reads in the trophy hall: the plaque of a pedestal, and the book with all the quests.

/** The words of a quest: its hint until it is done, then how it ended. */
const words = (id, quests) => esc(t('quests')[id][quests.has(id) ? 2 : 1]);

export const showPlaque = panel((id, quests) => {
  const [done, all] = listed(quests).reduce(([d, n], q) => [d + quests.has(q.id), n + 1], [0, 0]);
  openPanel(
    t('quests')[id][0],
    `<p class="lead">${words(id, quests)}</p><div class="quest-foot"><span class="muted">${esc(t('questCount')(done, all))}</span><button class="btn-row" id="quests-all">${esc(t('allQuests'))}</button></div>`,
    {
      skin: 'stone',
      icon: quests.has(id) ? 'trophy' : 'scroll',
      after: () =>
        (document.querySelector('#quests-all').onclick = () => {
          sfx.book();
          showQuests(quests);
        }),
    },
  );
});

export const showQuests = panel((quests) =>
  openPanel(
    t('menuItems').trophies,
    `<ul class="quests">${listed(quests)
      .map(({ id }) => {
        const done = quests.has(id);
        return `<li class="${done ? 'done' : ''}">${iconHTML('trophy')}<h3>${esc(t('quests')[id][0])}</h3><small>${esc(t(done ? 'questDone' : 'questToDo'))}</small><p>${words(id, quests)}</p></li>`;
      })
      .join('')}</ul>`,
    { skin: 'paper', icon: 'book' },
  ),
);
