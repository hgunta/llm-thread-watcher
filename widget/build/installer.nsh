!macro customInstall
  ; Shortcuts from before the OpenToaster rename
  Delete "$DESKTOP\LLM Thread Widget.lnk"
  Delete "$SMPROGRAMS\LLM Thread Widget.lnk"
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.hgunta.llmthreadwidget"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Electron"
    RMDir /r "$LOCALAPPDATA\llm-thread-widget-updater"
    RMDir /r "$LOCALAPPDATA\opentoaster-updater"
  ${endIf}
!macroend
