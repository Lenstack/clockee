import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

import { languages } from "@/constants/languages";

export const LanguageCombobox = ({
  value,
  onChange,
}: {
  value?: string;
  onChange?: (value: string | null) => void;
}) => {
  return (
    <Combobox items={languages} value={value} onValueChange={onChange}>
      <ComboboxInput placeholder="Seleccionar idioma" />
      <ComboboxContent>
        <ComboboxEmpty>No se encontraron idiomas.</ComboboxEmpty>
        <ComboboxList>
          {(language) => (
            <ComboboxItem key={language.locale} value={language.locale}>
              <div className="flex items-center gap-2">
                <span>{language.flag}</span>
                <span>{language.label}</span>
              </div>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
