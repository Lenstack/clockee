import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { languages } from "@/constants/languages";

export type Language = {
  label: string;
  locale: string;
  language: string;
  region: string;
  flag: string;
};

interface LanguageComboboxProps {
  value?: Language | null;
  defaultValue?: Language;
  onChange?: (language: Language | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function LanguageCombobox({
  value,
  defaultValue,
  onChange,
  placeholder = "Seleccionar idioma",
  disabled,
}: LanguageComboboxProps) {
  return (
    <Combobox<Language>
      items={languages}
      value={value ?? undefined}
      defaultValue={defaultValue}
      onValueChange={onChange}
      disabled={disabled}
      itemToStringValue={(item) =>
        item ? `${item.label} ${item.locale} ${item.language}` : ""
      }
    >
      <ComboboxInput placeholder={placeholder} />

      <ComboboxContent>
        <ComboboxEmpty>No se encontraron idiomas.</ComboboxEmpty>

        <ComboboxList>
          {(language) => (
            <ComboboxItem key={language.locale} value={language}>
              <div className="flex items-center gap-2">
                <span className="text-base">{language.flag}</span>
                <span>{language.label}</span>
                <span className="text-muted-foreground text-xs">
                  {language.locale}
                </span>
              </div>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
