; Instalator „Poczta by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "Mail by Paker"
!define EXE "Mail by Paker.exe"
!ifndef VERSION
  !define VERSION "0.14.3"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerMail"

OutFile "Mail-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Mail by Paker"
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "PakerSoft"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\Mail"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 200
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "Bezpieczna Poczta by Paker"
LangString T_WELCOME ${LANG_POLISH} "Bezpieczna Poczta by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Wszystkie skrzynki w jednym miejscu. Program ostrzega przed oszustwami i ocenia wiadomości tylko na tym komputerze.$\r$\n$\r$\nWersja testowa."
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH_TEXT ${LANG_POLISH} "Bezpieczna Poczta by Paker jest zainstalowana."
LangString T_RUN ${LANG_POLISH} "Uruchom Pocztę by Paker"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_SHORTCUT ${LANG_POLISH} "wszystkie skrzynki, mniej oszustw"
LangString APPTITLE ${LANG_ENGLISH} "Safe Mail by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Safe Mail by Paker"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "All mailboxes in one place. The program warns about scams and checks messages only on this computer.$\r$\n$\r$\nTest version."
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Safe Mail by Paker – done."
LangString T_RUN ${LANG_ENGLISH} "Run Safe Mail by Paker"
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_SHORTCUT ${LANG_ENGLISH} "all mailboxes, fewer scams"
LangString APPTITLE ${LANG_GERMAN} "Sichere E-Mail by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Sichere E-Mail by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Alle Postfächer an einem Ort. Das Programm warnt vor Betrug und prüft Nachrichten nur auf diesem Computer.$\r$\n$\r$\nTestversion."
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH_TEXT ${LANG_GERMAN} "Sichere E-Mail by Paker – fertig."
LangString T_RUN ${LANG_GERMAN} "Sichere E-Mail by Paker starten"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_SHORTCUT ${LANG_GERMAN} "alle Postfächer, weniger Betrug"
LangString APPTITLE ${LANG_FRENCH} "E-mail Sûr by Paker"
LangString T_WELCOME ${LANG_FRENCH} "E-mail Sûr by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Toutes vos boîtes au même endroit. Le programme signale les arnaques et n’analyse les messages que sur cet ordinateur.$\r$\n$\r$\nVersion de test."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH_TEXT ${LANG_FRENCH} "E-mail Sûr by Paker – terminé."
LangString T_RUN ${LANG_FRENCH} "Lancer E-mail Sûr by Paker"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_SHORTCUT ${LANG_FRENCH} "toutes les boîtes, moins d’arnaques"
LangString APPTITLE ${LANG_SPANISH} "Correo Seguro by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Correo Seguro by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Todos los buzones en un solo lugar. El programa avisa de estafas y revisa los mensajes solo en este equipo.$\r$\n$\r$\nVersión de prueba."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH_TEXT ${LANG_SPANISH} "Correo Seguro by Paker – listo."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Correo Seguro by Paker"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_SHORTCUT ${LANG_SPANISH} "todos los buzones, menos estafas"
LangString APPTITLE ${LANG_ITALIAN} "Posta Sicura by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Posta Sicura by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Tutte le caselle in un unico posto. Il programma avvisa delle truffe e controlla i messaggi solo su questo computer.$\r$\n$\r$\nVersione di prova."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Posta Sicura by Paker – fine."
LangString T_RUN ${LANG_ITALIAN} "Avvia Posta Sicura by Paker"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_SHORTCUT ${LANG_ITALIAN} "tutte le caselle, meno truffe"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Correio Seguro by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Correio Seguro by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Todas as caixas num só lugar. O programa avisa sobre fraudes e analisa as mensagens só neste computador.$\r$\n$\r$\nVersão de teste."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Correio Seguro by Paker – concluído."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Correio Seguro by Paker"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "todas as caixas, menos fraudes"
LangString APPTITLE ${LANG_DUTCH} "Veilige E-mail by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Veilige E-mail by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Alle mailboxen op één plek. Het programma waarschuwt voor oplichting en controleert berichten alleen op deze computer.$\r$\n$\r$\nTestversie."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH_TEXT ${LANG_DUTCH} "Veilige E-mail by Paker – klaar."
LangString T_RUN ${LANG_DUTCH} "Veilige E-mail by Paker starten"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_SHORTCUT ${LANG_DUTCH} "alle mailboxen, minder oplichting"
LangString APPTITLE ${LANG_CZECH} "Bezpečná pošta by Paker"
LangString T_WELCOME ${LANG_CZECH} "Bezpečná pošta by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Všechny schránky na jednom místě. Program varuje před podvody a zprávy posuzuje jen v tomto počítači.$\r$\n$\r$\nTestovací verze."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH_TEXT ${LANG_CZECH} "Bezpečná pošta by Paker – hotovo."
LangString T_RUN ${LANG_CZECH} "Spustit Bezpečná pošta by Paker"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_SHORTCUT ${LANG_CZECH} "všechny schránky, méně podvodů"
LangString APPTITLE ${LANG_SLOVAK} "Bezpečná pošta by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Bezpečná pošta by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Všetky schránky na jednom mieste. Program varuje pred podvodmi a správy posudzuje len v tomto počítači.$\r$\n$\r$\nTestovacia verzia."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Bezpečná pošta by Paker – hotovo."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Bezpečná pošta by Paker"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_SHORTCUT ${LANG_SLOVAK} "všetky schránky, menej podvodov"
LangString APPTITLE ${LANG_UKRAINIAN} "Безпечна пошта by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Безпечна пошта by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Усі скриньки в одному місці. Програма попереджає про шахрайство й перевіряє листи лише на цьому комп’ютері.$\r$\n$\r$\nТестова версія."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Безпечна пошта by Paker – готово."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Безпечна пошта by Paker"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_SHORTCUT ${LANG_UKRAINIAN} "усі скриньки, менше шахрайства"
LangString APPTITLE ${LANG_RUSSIAN} "Безопасная почта by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Безопасная почта by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Все ящики в одном месте. Программа предупреждает о мошенничестве и проверяет письма только на этом компьютере.$\r$\n$\r$\nТестовая версия."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Безопасная почта by Paker – готово."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Безопасная почта by Paker"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_SHORTCUT ${LANG_RUSSIAN} "все ящики, меньше мошенничества"
LangString APPTITLE ${LANG_TURKISH} "Güvenli Posta by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Güvenli Posta by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Tüm posta kutuları tek yerde. Program dolandırıcılığa karşı uyarır ve iletileri yalnızca bu bilgisayarda denetler.$\r$\n$\r$\nTest sürümü."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString T_FINISH_TEXT ${LANG_TURKISH} "Güvenli Posta by Paker – bitti."
LangString T_RUN ${LANG_TURKISH} "Güvenli Posta by Paker uygulamasını çalıştır"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_SHORTCUT ${LANG_TURKISH} "tüm posta kutuları, daha az dolandırıcılık"
LangString APPTITLE ${LANG_SIMPCHINESE} "安全邮件 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "安全邮件 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "所有邮箱集中一处。程序会警告诈骗，并仅在此电脑上检查邮件。$\r$\n$\r$\n测试版。"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "安全邮件 by Paker – 完成."
LangString T_RUN ${LANG_SIMPCHINESE} "运行 安全邮件 by Paker"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "所有邮箱，更少诈骗"
Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"


; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "Mail by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „Mail by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Mail by Paker"
    StrCpy $INSTDIR "$INSTDIR\Mail by Paker"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  ; dawne nazwy programu i skróty w innym języku
  Delete "$SMPROGRAMS\Poczta by Paker.lnk"
  Delete "$DESKTOP\Poczta by Paker.lnk"
  Delete "$SMPROGRAMS\Mail by Paker.lnk"
  Delete "$DESKTOP\Mail by Paker.lnk"
  Delete "$SMPROGRAMS\E-Mail by Paker.lnk"
  Delete "$DESKTOP\E-Mail by Paker.lnk"
  Delete "$SMPROGRAMS\E-mail by Paker.lnk"
  Delete "$DESKTOP\E-mail by Paker.lnk"
  Delete "$SMPROGRAMS\Correo by Paker.lnk"
  Delete "$DESKTOP\Correo by Paker.lnk"
  Delete "$SMPROGRAMS\Posta by Paker.lnk"
  Delete "$DESKTOP\Posta by Paker.lnk"
  Delete "$SMPROGRAMS\Correio by Paker.lnk"
  Delete "$DESKTOP\Correio by Paker.lnk"
  Delete "$SMPROGRAMS\Pošta by Paker.lnk"
  Delete "$DESKTOP\Pošta by Paker.lnk"
  Delete "$SMPROGRAMS\Пошта by Paker.lnk"
  Delete "$DESKTOP\Пошта by Paker.lnk"
  Delete "$SMPROGRAMS\Почта by Paker.lnk"
  Delete "$DESKTOP\Почта by Paker.lnk"
  Delete "$SMPROGRAMS\邮件 by Paker.lnk"
  Delete "$DESKTOP\邮件 by Paker.lnk"
  Delete "$SMPROGRAMS\Bezpieczna Poczta by Paker.lnk"
  Delete "$DESKTOP\Bezpieczna Poczta by Paker.lnk"
  Delete "$SMPROGRAMS\Safe Mail by Paker.lnk"
  Delete "$DESKTOP\Safe Mail by Paker.lnk"
  Delete "$SMPROGRAMS\Sichere E-Mail by Paker.lnk"
  Delete "$DESKTOP\Sichere E-Mail by Paker.lnk"
  Delete "$SMPROGRAMS\E-mail Sûr by Paker.lnk"
  Delete "$DESKTOP\E-mail Sûr by Paker.lnk"
  Delete "$SMPROGRAMS\Correo Seguro by Paker.lnk"
  Delete "$DESKTOP\Correo Seguro by Paker.lnk"
  Delete "$SMPROGRAMS\Posta Sicura by Paker.lnk"
  Delete "$DESKTOP\Posta Sicura by Paker.lnk"
  Delete "$SMPROGRAMS\Correio Seguro by Paker.lnk"
  Delete "$DESKTOP\Correio Seguro by Paker.lnk"
  Delete "$SMPROGRAMS\Veilige E-mail by Paker.lnk"
  Delete "$DESKTOP\Veilige E-mail by Paker.lnk"
  Delete "$SMPROGRAMS\Bezpečná pošta by Paker.lnk"
  Delete "$DESKTOP\Bezpečná pošta by Paker.lnk"
  Delete "$SMPROGRAMS\Безпечна пошта by Paker.lnk"
  Delete "$DESKTOP\Безпечна пошта by Paker.lnk"
  Delete "$SMPROGRAMS\Безопасная почта by Paker.lnk"
  Delete "$DESKTOP\Безопасная почта by Paker.lnk"
  Delete "$SMPROGRAMS\Güvenli Posta by Paker.lnk"
  Delete "$DESKTOP\Güvenli Posta by Paker.lnk"
  Delete "$SMPROGRAMS\安全邮件 by Paker.lnk"
  Delete "$DESKTOP\安全邮件 by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"
  ; Zgłoszenie programu jako poczty; domyślną wybiera sam użytkownik w ustawieniach Windows.
  WriteRegStr HKLM "Software\Classes\PakerMail.mailto" "" "$(APPTITLE)"
  WriteRegStr HKLM "Software\Classes\PakerMail.mailto" "URL Protocol" ""
  WriteRegStr HKLM "Software\Classes\PakerMail.mailto\DefaultIcon" "" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "Software\Classes\PakerMail.mailto\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  !define SMI "Software\Clients\Mail\PakerMail"
  WriteRegStr HKLM "${SMI}" "" "$(APPTITLE)"
  WriteRegStr HKLM "${SMI}\shell\open\command" "" '"$INSTDIR\${EXE}"'
  WriteRegStr HKLM "${SMI}\Capabilities" "ApplicationName" "$(APPTITLE)"
  WriteRegStr HKLM "${SMI}\Capabilities" "ApplicationDescription" "$(M_SHORTCUT)"
  WriteRegStr HKLM "${SMI}\Capabilities" "ApplicationIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${SMI}\Capabilities\URLAssociations" "mailto" "PakerMail.mailto"
  WriteRegStr HKLM "Software\RegisteredApplications" "Mail by Paker" "${SMI}\Capabilities"
  ${IfNot} ${FileExists} "$DESKTOP\$(APPTITLE).lnk"
    CreateShortCut "$DESKTOP\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"
  ${EndIf}
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  SetRegView 64
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegValue HKLM "Software\RegisteredApplications" "Mail by Paker"
  DeleteRegKey HKLM "Software\Clients\Mail\PakerMail"
  DeleteRegKey HKLM "Software\Classes\PakerMail.mailto"
  DeleteRegKey HKLM "Software\Paker\Mail"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "PakerMail" ; start z Windows
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
