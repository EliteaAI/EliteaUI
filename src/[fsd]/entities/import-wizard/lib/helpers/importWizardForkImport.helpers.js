import { isNullOrUndefined } from '@/common/utils';

const isBlockingImportError = item =>
  !item?.msg?.includes('was reused') && !item?.msg?.includes('existing toolkit ID:');

/**
 * Finds the `import_uuid` of the item a backend result/error entry belongs to.
 *
 * Entries that name their target (`import_uuid`) are matched by it. Others only carry the `index`
 * into the request payload, so `payload` must list the items in the order they were sent.
 */
export const getResponseItemImportUUID = (entry, payload) =>
  entry?.import_uuid ?? payload[entry?.index]?.import_uuid;

export const getErrorImportUUID = (errors, selectedData) => {
  // Look through each key in the errors object
  const errorIndex = [];

  for (const key in errors) {
    // eslint-disable-next-line no-prototype-builtins
    if (errors.hasOwnProperty(key)) {
      errors[key].forEach(item => {
        const importUUID = getResponseItemImportUUID(item, selectedData);

        if (importUUID && isBlockingImportError(item)) errorIndex.push(importUUID);
      });
    }
  }

  return errorIndex.sort((a, b) => a - b);
};

/**
 * Groups the backend error messages by the `import_uuid` of the item they belong to,
 * so the import dialog can show them on the matching card.
 * @returns {Record<string, string[]>}
 */
export const getErrorMessagesByImportUUID = (errors, selectedData) => {
  const messagesByUUID = {};

  for (const key in errors) {
    // eslint-disable-next-line no-prototype-builtins
    if (errors.hasOwnProperty(key)) {
      errors[key].forEach(item => {
        const importUUID = getResponseItemImportUUID(item, selectedData);

        if (!importUUID || !item?.msg || !isBlockingImportError(item)) return;

        const messages = messagesByUUID[importUUID] ?? [];

        if (!messages.includes(item.msg)) messages.push(item.msg);

        messagesByUUID[importUUID] = messages;
      });
    }
  }

  return messagesByUUID;
};

export const updateErrorMessages = async params => {
  const { index, errorMessages, setFieldValue } = params;

  await setFieldValue(`importItems[${index}].errorMessages`, errorMessages);
};

export const getImportedUUIDMap = (result, selectedData) => {
  // Look through each key in the errors object
  const uuidToIdMap = {};

  try {
    for (const key in result) {
      // eslint-disable-next-line no-prototype-builtins
      if (result.hasOwnProperty(key)) {
        result[key]?.forEach(item => {
          const sentItem = selectedData[item.index];

          if (sentItem?.import_uuid) {
            uuidToIdMap[sentItem.import_uuid] = { id: item.id, versions: {} };

            sentItem.versions?.forEach(version => {
              const { import_version_uuid, name } = version;

              if (import_version_uuid) {
                const foundCreatedVersion = item.versions?.find(it => it.name === name);

                if (foundCreatedVersion) {
                  uuidToIdMap[sentItem.import_uuid].versions[import_version_uuid] = foundCreatedVersion.id;
                }
              }
            });
          }
        });
      }
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error);
    //
  }

  return uuidToIdMap;
};

export const updateValidationStatus = async params => {
  const { data, index, validationStatus, setFieldValue, entityLink } = params;

  if (data[index].versions?.length && data[index].entity !== 'toolkits') {
    data[index].versions.map(async (_, versionItemIndex) => {
      await setFieldValue(
        `importItems[${index}].versions[${versionItemIndex}].validationStatus`,
        validationStatus,
      );

      if (entityLink)
        await setFieldValue(`importItems[${index}].versions[${versionItemIndex}].entityLink`, entityLink);
    });
  } else {
    await setFieldValue(`importItems[${index}].validationStatus`, validationStatus);

    if (entityLink) await setFieldValue(`importItems[${index}].entityLink`, entityLink);
  }
};

export const getExistingUUIDMap = (already_exists, selectedData) => {
  // Look through each key in the errors object
  const uuidToIdMap = {};

  try {
    for (const key in already_exists) {
      // eslint-disable-next-line no-prototype-builtins
      if (already_exists.hasOwnProperty(key)) {
        already_exists[key]?.forEach(item => {
          const { index, import_uuid } = item;
          const foundSelectedItem = isNullOrUndefined(index)
            ? selectedData.find(it => import_uuid && it.import_uuid === import_uuid)
            : selectedData[index];

          if (foundSelectedItem) {
            uuidToIdMap[foundSelectedItem.import_uuid] = { id: item.id, versions: {} };
            foundSelectedItem.versions?.forEach(version => {
              const { import_version_uuid, name } = version;

              if (import_version_uuid) {
                const foundCreatedVersion = item.versions.find(it => it.name === name);

                if (foundCreatedVersion) {
                  uuidToIdMap[foundSelectedItem.import_uuid].versions[import_version_uuid] =
                    foundCreatedVersion.id;
                }
              }
            });
          }
        });
      }
    }
  } catch {
    //
  }

  return uuidToIdMap;
};

export const updateAgentToolImportUUIDs = async params => {
  const { index, vIndex, tIndex, import_version_uuid, uuidMap, setFieldValue } = params;

  if (uuidMap) {
    const { id, versions } = uuidMap;
    await setFieldValue(
      `importItems[${index}].versions[${vIndex}].tools[${tIndex}].settings.import_uuid`,
      undefined,
    );
    await setFieldValue(
      `importItems[${index}].versions[${vIndex}].tools[${tIndex}].settings.application_id`,
      id,
    );
    if (versions[import_version_uuid]) {
      await setFieldValue(
        `importItems[${index}].versions[${vIndex}].tools[${tIndex}].settings.import_version_uuid`,
        undefined,
      );
      await setFieldValue(
        `importItems[${index}].versions[${vIndex}].tools[${tIndex}].settings.application_version_id`,
        versions[import_version_uuid],
      );
    }
  }
};
