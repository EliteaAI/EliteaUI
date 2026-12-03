import YAML from 'js-yaml';

export const getDuplicateNodeIdMessage = id =>
  `A node with the name "${id}" already exists. Rename one of the nodes so every name is unique.`;

const isNodeName = id => typeof id === 'string' && id.trim() !== '';

// The first node id used by more than one node, or undefined
export const findDuplicateNodeId = nodes => {
  if (!Array.isArray(nodes)) return undefined;
  const seenIds = new Set();
  return nodes
    .map(node => node?.id)
    .filter(isNodeName)
    .find(id => {
      if (seenIds.has(id)) return true;
      seenIds.add(id);
      return false;
    });
};

export const getDuplicateNodeIdError = nodes => {
  const duplicateId = findDuplicateNodeId(nodes);
  return duplicateId === undefined ? '' : getDuplicateNodeIdMessage(duplicateId);
};

// YAML that doesn't parse has no node list to check, so it gives no error here
export const getYamlDuplicateNodeIdError = yamlCode => {
  try {
    return getDuplicateNodeIdError(YAML.load(yamlCode || '')?.nodes);
  } catch {
    return '';
  }
};
