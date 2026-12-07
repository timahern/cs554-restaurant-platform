import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
  } from "react";
  
  import type { ReactNode } from "react";
  
  interface UnsavedChangesContextType {
    isDirty: boolean;
    isSaving: boolean;
    setIsDirty: (value: boolean) => void;
    setIsSaving: (value: boolean) => void;
    confirmDiscard: () => boolean;
  }
  
  const UnsavedChangesContext = createContext<
    UnsavedChangesContextType | undefined
  >(undefined);
  
  export function UnsavedChangesProvider({
    children,
  }: {
    children: ReactNode;
  }) {
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
  
    const confirmDiscard = useCallback(() => {
      if (isSaving) return false;
  
      if (!isDirty) return true;
  
      return window.confirm(
        "You have unsaved changes. Are you sure you want to discard them?"
      );
    }, [isDirty, isSaving]);
  
    useEffect(() => {
      if (!isDirty && !isSaving) return;
  
      const handleBeforeUnload = (
        event: BeforeUnloadEvent
      ) => {
        event.preventDefault();
        event.returnValue = "";
      };
  
      window.addEventListener(
        "beforeunload",
        handleBeforeUnload
      );
  
      return () => {
        window.removeEventListener(
          "beforeunload",
          handleBeforeUnload
        );
      };
    }, [isDirty, isSaving]);
  
    return (
      <UnsavedChangesContext.Provider
        value={{
          isDirty,
          isSaving,
          setIsDirty,
          setIsSaving,
          confirmDiscard,
        }}
      >
        {children}
      </UnsavedChangesContext.Provider>
    );
  }
  
  export function useUnsavedChanges() {
    const context = useContext(
      UnsavedChangesContext
    );
  
    if (!context) {
      throw new Error(
        "useUnsavedChanges must be used within an UnsavedChangesProvider"
      );
    }
  
    return context;
  }