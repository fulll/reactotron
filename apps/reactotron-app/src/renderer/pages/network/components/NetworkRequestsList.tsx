import React, { useState, useCallback, useRef, useMemo } from "react"
import styled, { keyframes } from "styled-components"
import Styles from "../network.styles"
import { Command, CommandTypeKey } from "reactotron-core-contract"
import { MdCallReceived, MdReceipt, MdContentCopy, MdFilterList } from "react-icons/md"
import { clipboard } from "electron"
import { apiToMarkdown, apiRequestToCurl } from "../utils/api-helpers"

interface NetworkRequestsListProps {
  filteredCommands: Command<CommandTypeKey, any>[]
  currentCommandId?: number
  onRequestClick: (messageId: number) => void
}

const ActionButtons = styled.div`
  display: flex;
  gap: 4px;
  position: absolute;
  right: 40px;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0;
  transition: opacity 0.2s;
  background: ${(props) => props.theme.backgroundSubtleLight};
  padding: 4px;
  border-radius: 4px;
  z-index: 10;
`

const IconButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  background: ${(props) => props.theme.backgroundLighter};
  color: ${(props) => props.theme.foregroundDark};
  border-radius: 4px;
  cursor: pointer;
  padding: 0;
  transition: all 0.2s;

  &:hover {
    background: ${(props) => props.theme.tag};
    color: ${(props) => props.theme.background};
    transform: scale(1.1);
  }

  svg {
    font-size: 14px;
  }
`

const RequestItemWrapper = styled.div`
  &:hover ${ActionButtons} {
    opacity: 1;
  }
`

const formatTime = (date: Date) => {
  const d = new Date(date)
  return d.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
}

const formatSize = (bytes: number) => {
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb.toFixed(2)} KB`
  }
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB`
}

const fadeInOut = keyframes`
  0% { opacity: 0; transform: translateX(-50%) translateY(8px); }
  15% { opacity: 1; transform: translateX(-50%) translateY(0); }
  85% { opacity: 1; transform: translateX(-50%) translateY(0); }
  100% { opacity: 0; transform: translateX(-50%) translateY(-4px); }
`

const CopyToast = styled.div`
  position: fixed;
  bottom: 40px;
  left: 50%;
  transform: translateX(-50%);
  background-color: ${(props) => props.theme.tag};
  color: ${(props) => props.theme.background};
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  z-index: 9999;
  pointer-events: none;
  animation: ${fadeInOut} 1.5s ease forwards;
`

const ScrollableList = styled.div`
  flex: 1;
  overflow-y: auto;
`

const MethodHeaderWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  width: 70px;
`

const FilterIcon = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  cursor: pointer;
  padding: 2px;
  border-radius: 3px;
  color: ${(props) => (props.$active ? props.theme.tag : props.theme.foregroundDark)};
  transition: all 0.15s ease;

  &:hover {
    color: ${(props) => props.theme.tag};
    background: ${(props) => props.theme.backgroundLighter};
  }

  svg {
    font-size: 14px;
  }
`

const FilterDropdown = styled.div`
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 4px;
  background: ${(props) => props.theme.backgroundSubtleDark};
  border: 1px solid ${(props) => props.theme.line};
  border-radius: 6px;
  padding: 8px 0;
  z-index: 100;
  min-width: 140px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
`

const FilterOption = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  color: ${(props) => props.theme.foregroundLight};
  text-transform: none;
  letter-spacing: 0;
  transition: background 0.15s;

  &:hover {
    background: ${(props) => props.theme.backgroundLighter};
  }

  input[type="checkbox"] {
    width: 14px;
    height: 14px;
    cursor: pointer;
    accent-color: ${(props) => props.theme.tag};
  }
`

const UrlCell = styled(Styles.RequestTableCell)`
  &.expanded {
    white-space: normal;
    word-break: break-all;
    overflow: visible;
    padding-top: 4px;
    padding-bottom: 4px;
  }
`

const {
  RequestContainer,
  RequestItem,
  RequestTableHeader,
  RequestTableHeaderCell,
  RequestTableCell,
} = Styles

export const NetworkRequestsList: React.FC<NetworkRequestsListProps> = ({
  filteredCommands,
  currentCommandId,
  onRequestClick,
}) => {
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<NodeJS.Timeout>()
  const [hiddenMethods, setHiddenMethods] = useState<Set<string>>(new Set(["HEAD"]))
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef<HTMLDivElement>(null)

  const allMethods = useMemo(() => {
    const methods = new Set<string>()
    filteredCommands.forEach((cmd) => {
      const m = cmd.payload?.request?.method?.toUpperCase()
      if (m) methods.add(m)
    })
    // Always show HEAD in the list even if no HEAD requests exist yet
    methods.add("HEAD")
    return Array.from(methods).sort()
  }, [filteredCommands])

  const toggleMethod = useCallback((method: string) => {
    setHiddenMethods((prev) => {
      const next = new Set(prev)
      if (next.has(method)) {
        next.delete(method)
      } else {
        next.add(method)
      }
      return next
    })
  }, [])

  const visibleCommands = useMemo(
    () =>
      filteredCommands.filter((cmd) => {
        const m = cmd.payload?.request?.method?.toUpperCase() || "N/A"
        return !hiddenMethods.has(m)
      }),
    [filteredCommands, hiddenMethods]
  )

  const hasActiveFilter = hiddenMethods.size > 0

  const showToast = useCallback((message: string) => {
    setToast(null)
    // Force re-mount to restart animation
    requestAnimationFrame(() => {
      setToast(message)
      if (toastTimer.current) clearTimeout(toastTimer.current)
      toastTimer.current = setTimeout(() => setToast(null), 1500)
    })
  }, [])

  return (
    <RequestContainer>
      {toast && <CopyToast key={toast + Date.now()}>{toast}</CopyToast>}
      <RequestTableHeader>
        <RequestTableHeaderCell width="80px">Time</RequestTableHeaderCell>
        <MethodHeaderWrapper ref={filterRef}>
          Method
          <FilterIcon
            $active={hasActiveFilter}
            onClick={() => setFilterOpen((prev) => !prev)}
            title="Filter methods"
          >
            <MdFilterList />
          </FilterIcon>
          {filterOpen && (
            <FilterDropdown>
              {allMethods.map((method) => (
                <FilterOption key={method}>
                  <input
                    type="checkbox"
                    checked={!hiddenMethods.has(method)}
                    onChange={() => toggleMethod(method)}
                  />
                  {method}
                </FilterOption>
              ))}
            </FilterDropdown>
          )}
        </MethodHeaderWrapper>
        <RequestTableHeaderCell width="flex">URL</RequestTableHeaderCell>
        <RequestTableHeaderCell width="70px">Status</RequestTableHeaderCell>
        <RequestTableHeaderCell width="100px">Size</RequestTableHeaderCell>
      </RequestTableHeader>
      <ScrollableList>
        {visibleCommands.map((command) => {
          const payloadBuffer = Buffer.from(JSON.stringify(command.payload), "utf8")
          const payloadSize = payloadBuffer.byteLength

          const shortenedUrl =
            command.payload?.request?.url?.split("://")[1] || command.payload?.request?.url || "N/A"

          const method = command.payload?.request?.method?.toUpperCase() || "N/A"
          const status = command.payload?.response?.status || "N/A"
          const time = formatTime(command.date)

          const handleCopyResponse = (e: React.MouseEvent) => {
            e.stopPropagation()
            const text = JSON.stringify(command.payload.response.body, null, 2)
            clipboard.writeText(text)
            showToast("Copied JSON response")
          }

          const handleCopyMarkdown = (e: React.MouseEvent) => {
            e.stopPropagation()
            const text = apiToMarkdown(command.payload)
            clipboard.writeText(text)
            showToast("Copied as Markdown")
          }

          const handleCopyCurl = (e: React.MouseEvent) => {
            e.stopPropagation()
            const text = apiRequestToCurl(command.payload)
            clipboard.writeText(text)
            showToast("Copied as cURL")
          }

          return (
            <RequestItemWrapper key={command?.messageId}>
              <RequestItem
                onClick={() => onRequestClick(command?.messageId)}
                className={currentCommandId === command?.messageId ? "active" : ""}
              >
                <RequestTableCell width="80px">{time}</RequestTableCell>
                <RequestTableCell width="70px" method={method}>
                  {method}
                </RequestTableCell>
                <UrlCell
                  width="flex"
                  title={command.payload?.request?.url}
                  className={currentCommandId === command?.messageId ? "expanded" : ""}
                >
                  {shortenedUrl}
                </UrlCell>
                <RequestTableCell width="70px" status={status}>
                  {status}
                </RequestTableCell>
                <RequestTableCell width="100px" title={`${payloadSize} bytes`}>
                  {formatSize(payloadSize)}
                </RequestTableCell>
                <ActionButtons>
                  <IconButton onClick={handleCopyResponse} title="Copy JSON response to clipboard">
                    <MdCallReceived />
                  </IconButton>
                  <IconButton onClick={handleCopyMarkdown} title="Copy as markdown to clipboard">
                    <MdReceipt />
                  </IconButton>
                  <IconButton onClick={handleCopyCurl} title="Copy JSON request as cURL">
                    <MdContentCopy />
                  </IconButton>
                </ActionButtons>
              </RequestItem>
            </RequestItemWrapper>
          )
        })}
      </ScrollableList>
    </RequestContainer>
  )
}
