import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

import { aiModels } from "@/constants/ai-models";
import { useMemo } from "react";

export type AiProvider = "openai" | "anthropic" | "google";

export type AiModel = {
  id: string;
  name: string;
  provider: AiProvider;
  description?: string;
  emoji?: string;
};

interface AiModelComboboxProps {
  value?: AiModel | null;
  defaultValue?: AiModel;
  onChange?: (model: AiModel | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  providerFilter?: AiModel["provider"];
}

export function AiModelCombobox({
  value,
  defaultValue,
  onChange,
  placeholder = "Seleccionar modelo",
  disabled,
  providerFilter,
}: AiModelComboboxProps) {
  const filteredModels = useMemo(() => {
    if (!providerFilter) return aiModels;
    return aiModels.filter((m) => m.provider === providerFilter);
  }, [providerFilter]);

  return (
    <Combobox<AiModel>
      items={filteredModels}
      value={value ?? undefined}
      defaultValue={defaultValue}
      onValueChange={onChange}
      disabled={disabled}
      itemToStringValue={(item) =>
        item ? `${item.name} ${item.provider} ${item.description ?? ""}` : ""
      }
    >
      <ComboboxInput placeholder={placeholder} />

      <ComboboxContent>
        <ComboboxEmpty>No se encontraron modelos.</ComboboxEmpty>

        <ComboboxList>
          {(model) => (
            <ComboboxItem key={model.id} value={model}>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span>{model.emoji}</span>
                  <span className="font-medium">{model.name}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {model.provider}
                  </span>
                </div>

                {model.description && (
                  <span className="text-xs text-muted-foreground">
                    {model.description}
                  </span>
                )}
              </div>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
