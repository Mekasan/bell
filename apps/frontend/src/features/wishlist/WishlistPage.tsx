import { useRef } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router';
import { getUserMessage } from '../../shared/api/api-error';
import { useDocumentTitle } from '../../shared/hooks/use-document-title';
import { EmptyState, ErrorState, LoadingGrid } from '../../shared/ui';
import { useWishlist } from './use-wishlist';
import { WishlistProductGrid } from './WishlistProductGrid';

interface WishlistContentProps {
  onRemove: () => void;
}

function WishlistContent({ onRemove }: WishlistContentProps) {
  const { data, error, isError, isPending, refetch } = useWishlist();

  if (isError) {
    return (
      <ErrorState
        message={getUserMessage(error)}
        onRetry={() => void refetch()}
      />
    );
  }
  if (isPending) return <LoadingGrid label="Loading wishlist" />;
  if (data.length === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        description="Products you like will show up here."
        action={
          <Button
            component={Link}
            to="/"
            nativeButton={false}
            variant="contained"
          >
            Browse products
          </Button>
        }
      />
    );
  }
  return <WishlistProductGrid products={data} onRemove={onRemove} />;
}

export function WishlistPage() {
  useDocumentTitle('Wishlist');
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The removed item's button disappears; keep keyboard users in place.
  const focusHeading = () => headingRef.current?.focus();

  return (
    <Stack spacing={3}>
      <Typography
        variant="h4"
        component="h1"
        tabIndex={-1}
        ref={headingRef}
        sx={{ '&:focus': { outline: 'none' } }}
      >
        Wishlist
      </Typography>
      <WishlistContent onRemove={focusHeading} />
    </Stack>
  );
}
