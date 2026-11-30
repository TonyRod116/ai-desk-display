Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"

Name "AI Desk Display"
OutFile "${SETUPFILE}"
InstallDir "$LOCALAPPDATA\Programs\AI Desk Display"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "AI Desk Display"
VIProductVersion "${PRODUCT_VERSION}.0"
VIAddVersionKey "ProductName" "AI Desk Display"
VIAddVersionKey "FileDescription" "AI Desk Display Setup"
VIAddVersionKey "LegalCopyright" "AI Desk Display contributors. See LICENSE.txt."
VIAddVersionKey "FileVersion" "${PRODUCT_VERSION}"

!define MUI_ICON "${ICONFILE}"
!define MUI_UNICON "${ICONFILE}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\AI Desk Display.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open AI Desk Display"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Install AI Desk Display on a Windows x64 computer." /SD IDOK
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "AI Desk Display needs Windows 10 or later." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "${APPDIR}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\AI Desk Display"
  CreateShortcut "$SMPROGRAMS\AI Desk Display\AI Desk Display.lnk" "$INSTDIR\AI Desk Display.exe"
  CreateShortcut "$SMPROGRAMS\AI Desk Display\Connect live data.lnk" "$INSTDIR\Connect-live-data.cmd"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay" "DisplayName" "AI Desk Display"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay" "DisplayIcon" "$INSTDIR\AI Desk Display.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\AI Desk Display\AI Desk Display.lnk"
  Delete "$SMPROGRAMS\AI Desk Display\Connect live data.lnk"
  RMDir "$SMPROGRAMS\AI Desk Display"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AiDeskDisplay"
  Delete "$INSTDIR\AI Desk Display.exe"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Wpf.dll"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Connect-live-data.cmd"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\WEBVIEW2-NOTICE.txt"
  RMDir /r "$INSTDIR\viewer"
  RMDir /r "$INSTDIR\monitor"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
