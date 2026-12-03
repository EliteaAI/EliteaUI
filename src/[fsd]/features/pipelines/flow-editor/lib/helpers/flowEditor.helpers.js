import { deepClone } from '@mui/x-data-grid/internals';

import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import { getToolkitSchema } from '@/[fsd]/shared/lib/helpers';
import { isNullOrUndefined } from '@/common/utils';
import { ToolTypes } from '@/pages/Applications/Components/Tools/consts';

export const measureNodes = (nodes, zoom, editorRef) => {
  return nodes.map(node => {
    const nodeEl = editorRef.current?.querySelector(`[data-id="${node.id}"]`);
    if (!nodeEl) return node;

    const rect = nodeEl.getBoundingClientRect();
    return {
      ...node,
      measured: {
        width: Math.ceil(rect.width / zoom),
        height: Math.ceil(rect.height / zoom),
      },
    };
  });
};

export const convertNode = (node, layoutVersion) => {
  if (!layoutVersion) {
    return {
      ...node,
      ...node,
      measured: undefined,
      style: undefined,
    };
  }
  return node;
};

export const updateNode = (id, yamlJsonObject, setYamlJsonObject, updateCallback) => {
  const oldNodes = [...(yamlJsonObject?.nodes || [])];
  const index = oldNodes.findIndex(node => node.id === id);

  if (index !== -1) {
    const newNodes = [...oldNodes.filter(node => node.id !== id)];
    const updatedNode = updateCallback(oldNodes[index]);
    newNodes.splice(index, 0, updatedNode);
    setYamlJsonObject({
      ...(yamlJsonObject || {}),
      nodes: newNodes,
    });
  }
};

export const updateYamlNode = (id, field, value, yamlJsonObject, setYamlJsonObject) => {
  updateNode(id, yamlJsonObject, setYamlJsonObject, node => ({
    ...node,
    [field]: value,
  }));
};

export const batchUpdateYamlNode = (id, value = {}, yamlJsonObject, setYamlJsonObject, replace = false) => {
  updateNode(id, yamlJsonObject, setYamlJsonObject, node => ({
    ...(!replace ? node : {}),
    ...value,
  }));
};

export const updateYamlNodeInputMappingVariable = (
  id,
  variable,
  value,
  yamlJsonObject,
  setYamlJsonObject,
  dataType,
) => {
  const v = value;

  if (v.type === 'fixed') {
    if (dataType === 'integer' || dataType === 'number') {
      try {
        v.value = JSON.parse(v.value);
      } catch {
        /* do nothing */
      }
    } else if (dataType === 'boolean') {
      v.value = v.value === true || v.value === 'true';
    }
  }

  updateNode(id, yamlJsonObject, setYamlJsonObject, node => ({
    ...node,
    input_mapping: {
      ...(node.input_mapping || {}),
      [variable]: v,
    },
  }));
};

export const removeYamlNodeVariablesMapping = (id, output, yamlJsonObject, setYamlJsonObject) => {
  updateNode(id, yamlJsonObject, setYamlJsonObject, node => {
    const clonedVariablesMapping = deepClone(node.variables_mapping || {});
    delete clonedVariablesMapping[output];

    return {
      ...node,
      variables_mapping: {
        ...clonedVariablesMapping,
      },
    };
  });
};

/**
 * Creates default mapping for application toolkit
 */
const createApplicationMapping = (existingMapping, selectedToolkit) => {
  return {
    mapping: {
      task: { ...(existingMapping?.task || { type: 'fstring', value: '' }) },
      ...(selectedToolkit?.variables?.reduce((result, variable) => {
        return {
          [variable.name]: {
            type: 'fixed',
            value: variable.value,
          },
          ...result,
        };
      }, {}) || {}),
    },
    mappingInfo: {
      task: {
        tooltip: '',
        type: 'fstring',
        value: '',
        data_type: 'string',
      },
      ...(selectedToolkit?.variables?.reduce((result, variable) => {
        return {
          [variable.name]: {
            tooltip: variable.description || '',
            type: 'fixed',
            value: variable.value,
          },
          ...result,
        };
      }, {}) || {}),
    },
    defaultValues: {
      task: '',
    },
  };
};

export const getInputMappingDefaultValue = (enumList, dataType, defaultValues, key) => {
  if (enumList?.length > 0) {
    return dataType !== 'array' ? enumList[0] : [];
  } else {
    return defaultValues[key] !== undefined ? defaultValues[key] : '';
  }
};

export const getEnumList = (type, schemaEnum, inputOptions) => {
  switch (type) {
    case 'fixed':
      return schemaEnum;
    case 'variable':
      return inputOptions.map(item => item.value);
    default:
      return [];
  }
};

/**
 * Gets appropriate default value based on property type
 * @param {Object} property - The property schema object with type and enum
 * @returns {*} Default value appropriate for the type
 */
const getDefaultValueForType = property => {
  const { type, enum: enumProp, items } = property;
  const enumValues = enumProp || items?.enum;

  // If enum values exist, use the first one as default
  if (enumValues?.length && type !== 'array') {
    return enumValues[0];
  }

  switch (type) {
    case 'boolean':
      return false;
    case 'array':
      return [];
    case 'object':
      return {};
    case 'integer':
    case 'number':
      return '';
    case 'string':
    default:
      return '';
  }
};

const getDataTypeOfMapping = value => {
  if (value.type) {
    return value.type;
  } else {
    if (value.anyOf) {
      const foundType = value.anyOf.find(v => v.type && v.type !== 'null')?.type;
      if (foundType) {
        return foundType;
      }
    }
  }
  return 'string';
};

const getEnumOfMapping = value => {
  if (value.enum) {
    return value.enum;
  } else if (value.items?.enum) {
    return value.items.enum;
  } else if (value.anyOf) {
    const foundEnum = value.anyOf.find(v => v.enum)?.enum;
    if (foundEnum?.length) {
      return foundEnum;
    }
  }
  return undefined;
};

const getMappingValue = (foundMapping, value, defaultValueForType) => {
  if (foundMapping) {
    return foundMapping.value;
  } else if (value.default !== undefined) {
    return value.default;
  } else {
    return defaultValueForType;
  }
};

export const getDefaultInputMappingOfTool = (
  toolkitSchemas,
  selectedTool,
  existingMapping,
  selectedToolkit,
  { dynamicArgsSchemas = {}, isSchemaResolved = false, mcpSchemas = {} } = {},
) => {
  if (selectedToolkit?.type === ToolTypes.application.value) {
    const { mapping, mappingInfo, defaultValues } = createApplicationMapping(
      existingMapping,
      selectedToolkit,
    );
    return { mapping, mappingInfo, defaultValues };
  }

  // For Remote MCP tools, extract args_schema from available_mcp_tools
  let schemaForTool =
    dynamicArgsSchemas?.[selectedTool] ||
    getToolkitSchema(selectedToolkit, toolkitSchemas, mcpSchemas)?.properties?.selected_tools?.args_schemas?.[
      selectedTool
    ];

  // Check if this is a Remote MCP tool with available_mcp_tools
  if (
    !schemaForTool &&
    (selectedToolkit?.meta?.mcp || selectedToolkit?.type === 'mcp') &&
    selectedToolkit?.settings?.available_mcp_tools
  ) {
    const mcpTool = selectedToolkit.settings.available_mcp_tools.find(
      tool => tool.value === selectedTool || tool.label === selectedTool,
    );
    if (mcpTool?.args_schema) {
      schemaForTool = mcpTool.args_schema;
    }
  }

  // For MCP tools, check both properties and inputSchema
  // MCP tools are identified by selectedToolkit.meta?.mcp flag
  const properties =
    selectedToolkit?.meta?.mcp || selectedToolkit?.type === 'mcp'
      ? schemaForTool?.properties || schemaForTool?.inputSchema?.properties || {}
      : schemaForTool?.properties || {};

  if (Object.entries(properties).length === 0 && selectedTool && !isSchemaResolved) {
    return {
      mapping: {
        ...existingMapping,
      },
      defaultValues: {},
    };
  }
  const mappingInfo = {};
  const mapping = Object.entries(properties).reduce((result, [key, value]) => {
    const foundMapping = existingMapping ? existingMapping[key] : undefined;
    const defaultValueForType = getDefaultValueForType(value);
    mappingInfo[key] = {
      enum: getEnumOfMapping(value),
      data_type: getDataTypeOfMapping(value),
      tooltip: value.description || '',
      type: 'fixed',
      value: getMappingValue(foundMapping, value, defaultValueForType),
      multiline: value.multiline === true,
    };
    return {
      [key]: foundMapping
        ? {
            ...foundMapping,
            enum: getEnumOfMapping(value),
          }
        : {
            type: 'fixed',
            value: value.default !== undefined ? value.default : defaultValueForType,
            enum: getEnumOfMapping(value),
          },
      ...result,
    };
  }, {});
  const defaultValues = Object.entries(properties).reduce((result, [key, value]) => {
    const defaultValueForType = getDefaultValueForType(value);
    return {
      [key]: value.default !== undefined ? value.default : defaultValueForType,
      ...result,
    };
  }, {});
  return { mapping, defaultValues, mappingInfo };
};

/**
 * Creates tooltips for application toolkit
 */
const createApplicationTooltips = selectedToolkit => {
  const tooltips = {
    task: 'Provides the main instruction or task for the agent being called.',
  };
  selectedToolkit?.settings?.variables?.forEach(variable => {
    tooltips[variable.name] = 'This is a variable from the agent';
  });
  return tooltips;
};

export const getRequiredInputsAndTooltips = (
  toolkitTypes,
  selectedTool,
  selectedToolkit,
  dynamicArgsSchemas = {},
  mcpSchemas = {},
) => {
  if (selectedToolkit?.type === ToolTypes.application.value) {
    const tooltips = createApplicationTooltips(selectedToolkit);
    return { required: ['task'], tooltips, enums: {} };
  }

  let schemaForTool =
    dynamicArgsSchemas?.[selectedTool] ||
    getToolkitSchema(selectedToolkit, toolkitTypes, mcpSchemas)?.properties?.selected_tools?.args_schemas?.[
      selectedTool
    ] ||
    {};

  // For Remote MCP tools, extract args_schema from available_mcp_tools
  if (
    !schemaForTool?.properties &&
    !schemaForTool?.inputSchema &&
    (selectedToolkit?.meta?.mcp || selectedToolkit?.type === 'mcp') &&
    selectedToolkit?.settings?.available_mcp_tools
  ) {
    const mcpTool = selectedToolkit.settings.available_mcp_tools.find(
      tool => tool.value === selectedTool || tool.label === selectedTool,
    );
    if (mcpTool?.args_schema) {
      schemaForTool = mcpTool.args_schema;
    }
  }

  const { required, inputSchema } = schemaForTool;
  return { required: required || inputSchema?.required || [] };
};

export const getNodeTypeFlags = (nodeId, sourceHandle, yamlNode) => ({
  isFromConditionNode: nodeId.endsWith(FlowEditorConstants.CONDITION_NODE_ID_SUFFIX) || yamlNode?.condition,
  isFromDecisionNode: nodeId.endsWith(FlowEditorConstants.DECISION_NODE_ID_SUFFIX) || yamlNode?.decision,
  isFromRouterHandle: sourceHandle?.startsWith(FlowEditorConstants.ROUTER_HANDLE_ID_SUFFIX),
  isFromHitlHandle: sourceHandle?.startsWith(FlowEditorConstants.HITL_HANDLE_ID_SUFFIX),
});

export const getTargetNodeTypeFlags = node => ({
  isTargetConditionNode: node.id.endsWith(FlowEditorConstants.CONDITION_NODE_ID_SUFFIX),
  isTargetDecisionNode: node.id.endsWith(FlowEditorConstants.DECISION_NODE_ID_SUFFIX),
  isTargetEndNode: node.id === FlowEditorConstants.PipelineNodeTypes.End,
});

/**
 * Checks if source is a special node type (condition, decision, or router)
 */
const isSpecialSourceNode = ({
  isFromConditionNode,
  isFromDecisionNode,
  isFromRouterHandle,
  isFromHitlHandle,
}) => {
  return isFromConditionNode || isFromDecisionNode || isFromRouterHandle || isFromHitlHandle;
};

/**
 * Checks if target is a special node type (condition or decision)
 */
const isSpecialTargetNode = ({ isTargetConditionNode, isTargetDecisionNode }) => {
  return isTargetConditionNode || isTargetDecisionNode;
};

export const canConnectToTarget = (sourceFlags, targetFlags, sourceYamlNode) => {
  const { isTargetEndNode } = targetFlags;

  // Special nodes cannot connect to other special nodes
  if (isSpecialSourceNode(sourceFlags) && isSpecialTargetNode(targetFlags)) {
    return false;
  }

  // To End nodes: only if source has no existing transition/condition/decision or transition = END
  if (isTargetEndNode && sourceYamlNode) {
    if (
      (sourceYamlNode.transition &&
        sourceYamlNode.transition !== FlowEditorConstants.PipelineNodeTypes.End) ||
      sourceYamlNode.condition ||
      sourceYamlNode.decision
    ) {
      return false;
    }
  }

  return true;
};

export const canCreateNodeType = (nodeType, sourceFlags) => {
  // Cannot create special node types (Condition/Decision) from special source nodes
  if (
    (nodeType === FlowEditorConstants.PipelineNodeTypes.Condition ||
      nodeType === FlowEditorConstants.PipelineNodeTypes.Decision) &&
    isSpecialSourceNode(sourceFlags)
  ) {
    return false;
  }

  return true;
};

export const getAllowedNodeTypes = () =>
  Object.keys(FlowEditorConstants.PipelineNodeTypes)
    .sort()
    .filter(
      key =>
        key !== FlowEditorConstants.PipelineNodeTypeNames[FlowEditorConstants.PipelineNodeTypes.End] &&
        key !== FlowEditorConstants.PipelineNodeTypeNames[FlowEditorConstants.PipelineNodeTypes.Ghost] &&
        key !== FlowEditorConstants.PipelineNodeTypeNames[FlowEditorConstants.PipelineNodeTypes.Default] &&
        key !== FlowEditorConstants.PipelineNodeTypeNames[FlowEditorConstants.PipelineNodeTypes.Function],
    )
    .map(key => FlowEditorConstants.PipelineNodeTypes[key]);

export const getToolName = tool =>
  typeof tool === 'string' ? tool : tool.name || tool.description || tool.path;

const FREE_POSITION_MAX_STEPS = 40;

const getNodeRect = node => ({
  x: node.position.x,
  y: node.position.y,
  width: node.measured?.width ?? FlowEditorConstants.NODE_CARD_WIDTH,
  height:
    node.measured?.height ??
    FlowEditorConstants.NodeHeightMap[node.type] ??
    FlowEditorConstants.NodeHeightMap[FlowEditorConstants.PipelineNodeTypes.Default],
});

/**
 * Finds a top-left position for a new node of `size` inside `viewRect` (flow coordinates)
 * that keeps `gap` clear of every existing node. Candidates closest to the view centre win.
 * Falls back to below the lowest node when the view has no free slot.
 */
const getOccupiedRects = nodes =>
  nodes
    .filter(node => node.type !== FlowEditorConstants.PipelineNodeTypes.Ghost && !node.hidden)
    .map(getNodeRect);

const overlapsAny = (rects, x, y, size, gap) =>
  rects.some(
    rect =>
      x < rect.x + rect.width + gap &&
      x + size.width + gap > rect.x &&
      y < rect.y + rect.height + gap &&
      y + size.height + gap > rect.y,
  );

export const findFreeNodePosition = ({ viewRect, nodes = [], size, gap = 40 }) => {
  const rects = getOccupiedRects(nodes);
  const overlaps = (x, y) => overlapsAny(rects, x, y, size, gap);

  const centre = {
    x: viewRect.x + (viewRect.width - size.width) / 2,
    y: viewRect.y + (viewRect.height - size.height) / 2,
  };
  const maxX = viewRect.x + viewRect.width - size.width;
  const maxY = viewRect.y + viewRect.height - size.height;
  const stepX = Math.max(gap, viewRect.width / FREE_POSITION_MAX_STEPS);
  const stepY = Math.max(gap, viewRect.height / FREE_POSITION_MAX_STEPS);

  const candidates = [];
  for (let y = viewRect.y; y <= maxY; y += stepY) {
    for (let x = viewRect.x; x <= maxX; x += stepX) {
      candidates.push({ x, y, distance: (x - centre.x) ** 2 + (y - centre.y) ** 2 });
    }
  }
  candidates.unshift({ ...centre, distance: -1 });
  candidates.sort((a, b) => a.distance - b.distance);

  const free = candidates.find(candidate => !overlaps(candidate.x, candidate.y));
  if (free) return { x: free.x, y: free.y, isInView: true };

  const bottom = rects.reduce((max, rect) => Math.max(max, rect.y + rect.height), -Infinity);
  return { x: centre.x, y: bottom + gap, isInView: false };
};

/**
 * Finds a top-left position for a node of `size` next to `origin`, stepping `offset` down and right
 * until it keeps `gap` clear of every node in `nodes`. Falls back to the last step tried.
 * `nodes` must not include the node at `origin`: the new card cascades over it.
 */
export const findFreeOffsetPosition = ({ origin, nodes = [], size, offset = 40, gap = 0 }) => {
  const rects = getOccupiedRects(nodes);
  let candidate = origin;
  for (let step = 1; step <= FREE_POSITION_MAX_STEPS; step++) {
    candidate = { x: origin.x + offset * step, y: origin.y + offset * step };
    if (!overlapsAny(rects, candidate.x, candidate.y, size, gap)) return candidate;
  }
  return candidate;
};

const getNormalInitialNodeId = (type, nodes = []) => {
  const filterNodeNames = nodes.map(node => node.id);
  for (let index = 0; ; index++) {
    const newId =
      (FlowEditorConstants.InitialNodeId[type] ||
        FlowEditorConstants.InitialNodeId[FlowEditorConstants.PipelineNodeTypes.Custom]) +
      ' ' +
      (index + 1);
    if (!filterNodeNames.find(id => id.replace(/\s/g, '') === newId.replace(/\s/g, ''))) {
      return newId;
    }
  }
};

export const getInitialNodeId = (type, nodes = []) => {
  return type !== FlowEditorConstants.PipelineNodeTypes.Condition
    ? getNormalInitialNodeId(type, nodes)
    : `Condition${new Date().getTime()}${FlowEditorConstants.CONDITION_NODE_ID_SUFFIX}`;
};

export const generateNodeIdByType = (type, nodes) => {
  return {
    id: getInitialNodeId(type, nodes),
    type,
    ...(FlowEditorConstants.InitialNodeData[type] || {}),
  };
};

export const formatFStringValue = value => {
  try {
    if (typeof value === 'string' || isNullOrUndefined(value)) {
      return value;
    }
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};
