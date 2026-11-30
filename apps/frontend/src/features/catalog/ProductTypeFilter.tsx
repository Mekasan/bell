import { ProductTypeSchema, type ProductType } from '@catalog/shared';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

const ALL = 'All';
const OPTIONS = [ALL, ...ProductTypeSchema.options] as const;

interface ProductTypeFilterProps {
  value: ProductType | undefined;
  onChange: (type: ProductType | undefined) => void;
}

export function ProductTypeFilter({ value, onChange }: ProductTypeFilterProps) {
  return (
    <ToggleButtonGroup
      exclusive
      aria-label="Product type"
      value={value ?? ALL}
      onChange={(_event, selected: string | null) => {
        if (selected === null) return; // clicking the active button keeps it selected
        const type = ProductTypeSchema.safeParse(selected);
        onChange(type.success ? type.data : undefined);
      }}
    >
      {OPTIONS.map((option) => (
        <ToggleButton key={option} value={option}>
          {option}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
