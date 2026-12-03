import { iconCoach } from './svgIcons.js';

export function renderCoachBubbleHTML({ text }) {
  return `
    <div class="coach-bubble">
      <div class="coach-bubble__avatar">${iconCoach()}</div>
      <p class="coach-bubble__text">${text}</p>
    </div>
  `;
}
