import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';

export interface WishlistToggleButtonProps {
  productName: string;
  inWishlist: boolean;
  onToggle: () => void;
}

export function WishlistToggleButton({
  productName,
  inWishlist,
  onToggle,
}: WishlistToggleButtonProps) {
  const label = inWishlist
    ? `Remove ${productName} from wishlist`
    : `Add ${productName} to wishlist`;

  return (
    <Tooltip title={label}>
      <IconButton
        aria-label={label}
        aria-pressed={inWishlist}
        color={inWishlist ? 'error' : 'default'}
        onClick={onToggle}
      >
        {inWishlist ? <FavoriteIcon /> : <FavoriteBorderIcon />}
      </IconButton>
    </Tooltip>
  );
}
