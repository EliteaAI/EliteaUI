// Skills show usage by the current project's agents instead of run counts.
import ConceptRatingValue from './ConceptRatingValue';
import ConceptRuns from './ConceptRuns';
import ConceptUsedBy from './ConceptUsedBy';
import { ratingOf, runsOf } from './discover.helpers';

export const agentRowNumbers = (agent, myRating) => (
  <>
    <ConceptRatingValue {...ratingOf(agent, myRating)} />
    <ConceptRuns runs={runsOf(agent)} />
  </>
);

export const skillRowNumbers = (skill, myRating) => (
  <>
    <ConceptUsedBy
      agents={skill.in_your_agents}
      title="In your agents"
    />
    <ConceptRatingValue {...ratingOf(skill, myRating)} />
  </>
);
