import { useState, type ReactNode } from 'react';
import type { Product } from '@catalog/shared';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ImageNotSupportedIcon from '@mui/icons-material/ImageNotSupportedOutlined';
import { PriceTag } from '../PriceTag';

const IMAGE_ASPECT_RATIO = '4 / 3';

export interface ProductCardProps {
  product: Product;
  /** Rendered in the card footer, e.g. a wishlist toggle. */
  action?: ReactNode;
}

export function ProductCard({ product, action }: ProductCardProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const imageFailed = failedImage === product.image;

  return (
    <Card
      component="article"
      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      {imageFailed ? (
        <Box
          role="img"
          aria-label={product.name}
          sx={{
            aspectRatio: IMAGE_ASPECT_RATIO,
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'action.hover',
            color: 'text.secondary',
          }}
        >
          <ImageNotSupportedIcon fontSize="large" aria-hidden />
        </Box>
      ) : (
        <CardMedia
          component="img"
          image={product.image}
          alt={product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedImage(product.image)}
          sx={{ aspectRatio: IMAGE_ASPECT_RATIO, objectFit: 'cover' }}
        />
      )}
      <CardContent sx={{ flexGrow: 1 }}>
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Typography variant="h6" component="h2">
            {product.name}
          </Typography>
          <Chip label={product.type} size="small" />
          <PriceTag price={product.price} />
        </Stack>
      </CardContent>
      {action ? (
        <CardActions sx={{ justifyContent: 'flex-end' }}>{action}</CardActions>
      ) : null}
    </Card>
  );
}
