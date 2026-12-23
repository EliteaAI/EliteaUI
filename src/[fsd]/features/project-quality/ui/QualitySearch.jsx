import { memo, useCallback } from 'react';

import StyledSearchInput from '@/components/SearchInput';

import { useDebouncedSearch } from '../lib/hooks/useDebouncedSearch.hooks';
import { qualitySearchSx } from './qualityTable.styles';

// The search over a tab's table: its value is the address's, written after a pause
const QualitySearch = memo(props => {
  const { value, onCommit, placeholder, testId, width } = props;
  const { text, setText } = useDebouncedSearch(value, onCommit);
  const handleChange = useCallback(event => setText(event.target.value), [setText]);

  return (
    <StyledSearchInput
      search={text}
      onChangeSearch={handleChange}
      placeholder={placeholder}
      sx={theme => ({ ...qualitySearchSx(theme), ...(width && { width }) })}
      testId={testId}
    />
  );
});

QualitySearch.displayName = 'QualitySearch';

export default QualitySearch;
