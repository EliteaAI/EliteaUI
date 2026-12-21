import { memo } from 'react';

import { useLocation } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { useBreadcrumbTrail } from '@/[fsd]/shared/lib/hooks';
import { SearchParams, ViewMode } from '@/common/constants';
import RouteDefinitions from '@/routes';

import BreadcrumbItem from './BreadcrumbItem';
import BreadcrumbMenuTrigger from './BreadcrumbMenuTrigger';

const ENTITY_DETAIL_ROUTES = new Set([
  RouteDefinitions.ApplicationsDetail,
  RouteDefinitions.PipelineDetail,
  RouteDefinitions.ToolkitDetail,
  RouteDefinitions.MCPDetail,
  RouteDefinitions.AppDetail,
  RouteDefinitions.SkillsDetail,
]);

const entityDetailSearch = (crumbKey, search) => {
  if (!ENTITY_DETAIL_ROUTES.has(crumbKey)) return search;
  const params = new URLSearchParams(search);
  params.set(SearchParams.ViewMode, ViewMode.Owner);
  return `?${params}`;
};

const Breadcrumbs = memo(props => {
  const { menus = {}, entityName, currentLabel } = props;
  const trail = useBreadcrumbTrail({ entityName, currentLabel });
  const { search } = useLocation();
  const styles = breadcrumbsStyles();

  if (!trail.length) return null;

  return (
    <Box
      component="nav"
      aria-label="Breadcrumb"
      sx={styles.wrapper}
      data-testid="breadcrumbs"
    >
      <Box
        component="ol"
        sx={styles.list}
      >
        {trail.map((crumb, index) => (
          <Box
            component="li"
            key={crumb.key}
            sx={styles.item}
          >
            {index > 0 && (
              <Typography
                aria-hidden
                variant="headingSmall"
                sx={styles.separator}
              >
                /
              </Typography>
            )}
            {/* The crumb for the page you are on stays plain text — a switcher only makes sense
                while the crumb still points somewhere other than here. */}
            {menus[crumb.key] && !crumb.isCurrent ? (
              <BreadcrumbMenuTrigger
                label={crumb.label}
                testId={crumb.entry.testId}
                menu={menus[crumb.key]}
              />
            ) : (
              <BreadcrumbItem
                label={crumb.label}
                to={
                  crumb.isCurrent
                    ? crumb.to
                    : { pathname: crumb.to, search: entityDetailSearch(crumb.key, search) }
                }
                isCurrent={crumb.isCurrent}
                testId={crumb.entry.testId}
              />
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
});

Breadcrumbs.displayName = 'Breadcrumbs';

/** @type {MuiSx} */
const breadcrumbsStyles = () => ({
  wrapper: {
    display: 'flex',
    minWidth: 0,
    overflow: 'hidden',
  },
  list: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    minWidth: 0,
    overflow: 'hidden',
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  item: {
    display: 'flex',
    alignItems: 'center',
    minWidth: 0,
  },
  separator: ({ palette }) => ({
    color: palette.text.primary,
    marginX: '0.5rem',
    flexShrink: 0,
  }),
});

export default Breadcrumbs;
