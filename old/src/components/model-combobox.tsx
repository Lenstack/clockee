import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxSeparator,
} from "@/components/ui/combobox";

import { models } from "@/constants/models";

export const ModelCombobox = () => {
  return (
    <Combobox items={models}>
      <ComboboxInput placeholder="Select a model" />
      <ComboboxContent>
        <ComboboxEmpty>No models found.</ComboboxEmpty>
        <ComboboxList>
          {(group, index) => (
            <ComboboxGroup key={group.provider} items={group.models}>
              <ComboboxLabel>{group.provider}</ComboboxLabel>

              <ComboboxCollection>
                {(model) => (
                  <ComboboxItem key={model.id} value={model.name}>
                    <div className="flex flex-col">
                      <span className="font-medium">{model.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {model.description}
                      </span>
                    </div>
                  </ComboboxItem>
                )}
              </ComboboxCollection>

              {index < models.length - 1 && <ComboboxSeparator />}
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
