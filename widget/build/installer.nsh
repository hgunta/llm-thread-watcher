!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.hgunta.llmthreadwidget"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Electron"
    RMDir /r "$LOCALAPPDATA\llm-thread-widget-updater"
  ${endIf}
!macroend
