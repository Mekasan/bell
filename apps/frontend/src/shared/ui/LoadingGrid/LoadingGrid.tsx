import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import { TestIds } from '../../test-ids';
import { GRID_ITEM_SIZE, GRID_SPACING } from '../ProductGrid';

const PLACEHOLDER_COUNT = 8;

/** Readable by screen readers only. */
const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;

export interface LoadingGridProps {
  /** Accessible description of what is loading, e.g. "Loading products". */
  label: string;
}

export function LoadingGrid({ label }: LoadingGridProps) {
  return (
    <Grid
      container
      spacing={GRID_SPACING}
      role="status"
      aria-label={label}
      aria-busy="true"
      data-testid={TestIds.loadingGrid}
    >
      <Box component="span" sx={visuallyHidden}>
        {label}
      </Box>
      {Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
        <Grid key={index} size={GRID_ITEM_SIZE}>
          <Card aria-hidden>
            <Skeleton
              variant="rectangular"
              sx={{ aspectRatio: '4 / 3', height: 'auto' }}
            />
            <CardContent>
              <Skeleton variant="text" width="80%" />
              <Skeleton variant="text" width="40%" />
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
