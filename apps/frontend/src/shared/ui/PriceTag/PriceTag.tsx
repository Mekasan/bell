import Typography from '@mui/material/Typography';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export interface PriceTagProps {
  price: number;
}

export function PriceTag({ price }: PriceTagProps) {
  return (
    <Typography component="span" variant="subtitle1" color="text.primary">
      {usd.format(price)}
    </Typography>
  );
}
