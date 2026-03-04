import { createContext, useContext, type ReactNode } from "react";
import { useGetMe } from "@/hooks/use-me";

type SessionContextType = {
  session: any | null;
  isLoading: boolean;
};

const SessionContext = createContext<SessionContextType>({
  session: null,
  isLoading: true,
});

export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const { data, isLoading } = useGetMe();

  return (
    <SessionContext.Provider
      value={{
        session: data?.session ?? null,
        isLoading,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
};

export const useSession = () => useContext(SessionContext);
