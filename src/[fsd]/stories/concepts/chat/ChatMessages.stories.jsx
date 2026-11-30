// Chat concept — page «5 Chat messages» (issue 2 of 2): the chat's messages and input field restyled.
// Figma: Alita Project 31851:28727, 31851:28611. The header, its access control and the chat's background come from the
// page «4 Chat access» (issue 1 of 2) and are not part of this issue. What this page changes against the page «4 Chat access»:
// - 16 px between the messages and the field; the text fades out 32 px at the top and bottom of the scroll area;
// - a question on the right, at most 600 px, its background kept; an answer with no background;
// - no «George Smith to gpt-5» over a question and no «to Message» over an answer: the name (14 px) and the time stay;
// - the text of questions and answers: text.secondary, weight 400 dark, 500 light;
// - «Thought for N secs» with no line under it, 16 px to the answer;
// - the actions of a message show under the pointer (a question's stay 0.4 s after it leaves); the last answer keeps
//   them in view, on the left.
// Sample data, not wired to the API.
import { userEvent } from 'storybook/test';

import { ACCESS_CHAT_ID } from './chat.data';
import { at, control } from './chatAccess.story.helpers';
import { freshChat, screen } from './conceptScreen';
import { NEW_CHAT } from './conceptScreen.constants';

export default {
  title: 'concepts/Chat/5 Chat messages',
  tags: ['screenshot'],
  parameters: { layout: 'fullscreen' },
  beforeEach: freshChat,
};

const ACCESS_CHAT = `/chat?conversation=${ACCESS_CHAT_ID}`;
const render = screen({ concept: true, whoAnswers: true, chatAccess: true, chatMessages: true });

// Two questions and two answers: questions on the right, answers with no background, the last answer's actions in view.
export const Chat = {
  name: '1 Chat — questions and answers',
  render,
  decorators: at(ACCESS_CHAT, 'private'),
  play: control,
};

// The pointer on the first question: its actions show under it, on the right.
export const QuestionHover = {
  name: '2 Chat — actions of a question under the pointer',
  render,
  decorators: at(ACCESS_CHAT, 'private'),
  play: async context => {
    const found = await control(context);
    if (!found) return;
    const [question] = await found.page.findAllByText(/^Find the bugs/, {}, { timeout: 5000 });
    await userEvent.hover(question);
  },
};

// A new chat: the input field with the new chat's restyle.
export const NewChat = {
  name: '3 New chat — the input field',
  render,
  decorators: at(NEW_CHAT),
  play: control,
};
