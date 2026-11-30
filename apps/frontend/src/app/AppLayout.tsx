import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation } from 'react-router';
import AppBar from '@mui/material/AppBar';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useWishlist } from '../features/wishlist/use-wishlist';
import { fetchStoreName } from './api';
import { ErrorBoundary } from './ErrorBoundary';

const MAIN_ID = 'main-content';
const FALLBACK_STORE_NAME = 'Product Library';

function wishlistLinkLabel(count: number): string {
  return `Wishlist, ${count} ${count === 1 ? 'item' : 'items'}`;
}

function SkipLink() {
  return (
    <Link
      href={`#${MAIN_ID}`}
      sx={(theme) => ({
        position: 'absolute',
        left: theme.spacing(1),
        top: theme.spacing(1),
        zIndex: theme.zIndex.tooltip,
        px: 2,
        py: 1,
        borderRadius: 1,
        bgcolor: 'background.paper',
        transform: 'translateY(-200%)',
        '&:focus': { transform: 'none' },
      })}
    >
      Skip to main content
    </Link>
  );
}

function StoreHeader() {
  const { data: storeName } = useQuery({
    queryKey: ['store-name'],
    queryFn: fetchStoreName,
  });
  const { data: wishlist } = useWishlist();
  const wishlistCount = wishlist?.length ?? 0;

  return (
    <AppBar position="static">
      <Toolbar sx={{ gap: 3 }}>
        <Typography variant="h6" component="p" sx={{ flexGrow: 1 }}>
          {storeName ?? FALLBACK_STORE_NAME}
        </Typography>
        <Stack component="nav" aria-label="Main" direction="row" spacing={1}>
          <Button
            component={NavLink}
            to="/"
            end
            nativeButton={false}
            color="inherit"
          >
            Products
          </Button>
          <Button
            component={NavLink}
            to="/wishlist"
            nativeButton={false}
            color="inherit"
            aria-label={wishlistLinkLabel(wishlistCount)}
          >
            <Badge
              badgeContent={wishlistCount}
              color="secondary"
              showZero
              sx={{ pr: 1.5 }}
            >
              Wishlist
            </Badge>
          </Button>
        </Stack>
      </Toolbar>
    </AppBar>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <SkipLink />
      <StoreHeader />
      <Container
        component="main"
        id={MAIN_ID}
        tabIndex={-1}
        sx={{ flex: 1, py: 4, '&:focus': { outline: 'none' } }}
      >
        {/* Keyed by path so navigating away from a crashed page recovers. */}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </Container>
    </Box>
  );
}
