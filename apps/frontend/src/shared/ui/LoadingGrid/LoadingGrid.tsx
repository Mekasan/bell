import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import { TestIds } from '../../test-ids';
import { GRID_ITEM_SIZE, GRID_SPACING } from '../ProductGrid/ProductGrid';

const PLACEHOLDER_COUNT = 8;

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
