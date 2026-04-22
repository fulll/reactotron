import React, { useCallback, useState } from "react"
import styled, { ThemeProvider } from "styled-components"

import useColorScheme from "../../hooks/useColorScheme"
import { ColorScheme, themes } from "../../themes"

const ReactotronContainer = styled.div`
  font-family: ${(props) => props.theme.fontFamily};
  font-size: 0.94em;
  width: 100%;
  height: 100%;
  user-select: none;
`

interface ColorSchemeContextType {
  colorScheme: ColorScheme
  toggleColorScheme: () => void
}

export const ColorSchemeContext = React.createContext<ColorSchemeContextType>({
  colorScheme: "dark",
  toggleColorScheme: () => {},
})

const ReactotronAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme()
  const [override, setOverride] = useState<ColorScheme | null>(null)

  const colorScheme = override ?? systemScheme

  const toggleColorScheme = useCallback(() => {
    setOverride((prev) => {
      const current = prev ?? systemScheme
      return current === "dark" ? "light" : "dark"
    })
  }, [systemScheme])

  return (
    <ColorSchemeContext.Provider value={{ colorScheme, toggleColorScheme }}>
      <ThemeProvider theme={themes[colorScheme]}>
        <ReactotronContainer>{children}</ReactotronContainer>
      </ThemeProvider>
    </ColorSchemeContext.Provider>
  )
}

export default ReactotronAppProvider
