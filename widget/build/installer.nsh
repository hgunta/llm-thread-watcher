; Fill these in once the extension is published, so the installer can add it to Chrome and Edge.
!define CHROME_EXTENSION_ID ""
!define EDGE_EXTENSION_ID ""

!macro customInstall
  ; Shortcuts from before the OpenToaster rename
  Delete "$DESKTOP\LLM Thread Widget.lnk"
  Delete "$SMPROGRAMS\LLM Thread Widget.lnk"
  !if "${CHROME_EXTENSION_ID}" != ""
    WriteRegStr HKCU "Software\Google\Chrome\Extensions\${CHROME_EXTENSION_ID}" "update_url" "https://clients2.google.com/service/update2/crx"
  !endif
  !if "${EDGE_EXTENSION_ID}" != ""
    WriteRegStr HKCU "Software\Microsoft\Edge\Extensions\${EDGE_EXTENSION_ID}" "update_url" "https://edge.microsoft.com/extensionwebstorebase/v1/crx"
  !endif
!macroend

!macro customUnInit
  ${ifNot} ${isUpdated}
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --remove-hooks'
  ${endIf}
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.hgunta.llmthreadwidget"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Electron"
    RMDir /r "$LOCALAPPDATA\llm-thread-widget-updater"
    RMDir /r "$LOCALAPPDATA\opentoaster-updater"
    RMDir /r "$APPDATA\LLM Thread Widget"
    !if "${CHROME_EXTENSION_ID}" != ""
      DeleteRegKey HKCU "Software\Google\Chrome\Extensions\${CHROME_EXTENSION_ID}"
    !endif
    !if "${EDGE_EXTENSION_ID}" != ""
      DeleteRegKey HKCU "Software\Microsoft\Edge\Extensions\${EDGE_EXTENSION_ID}"
    !endif
    ; The uninstaller's working directory is $INSTDIR, which keeps the empty folder alive.
    SetOutPath $TEMP
    RMDir /r "$INSTDIR"
  ${endIf}
!macroend
