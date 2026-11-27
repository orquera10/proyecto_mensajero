@echo off

rem 1. Desinstalar Pidgin si todavia existiera
if exist "C:\Program Files (x86)\Pidgin\pidgin-uninst.exe" (
    start /wait "" "C:\Program Files (x86)\Pidgin\pidgin-uninst.exe" /S
)
if exist "C:\Program Files\Pidgin\pidgin-uninst.exe" (
    start /wait "" "C:\Program Files\Pidgin\pidgin-uninst.exe" /S
)

rem 2. Si este equipo ya actualizo a la version 1.2.0, no hacer nada
if exist "C:\Program Files\Mensajero Institucional\v1.2.0.tag" goto END

rem 3. Instalar / Actualizar a la version 1.2.0
start /wait msiexec.exe /i "\\NAS-SNAF\Informatica\utilidades\01-ParaINSTALAR\Mensajero Institucional 1.2.0.msi" /qn /norestart

rem 4. Crear marca testigo de la version 1.2.0 para no reinstalar en los siguientes reinicios
if exist "C:\Program Files\Mensajero Institucional\Mensajero Institucional.exe" (
    echo 1.2.0 > "C:\Program Files\Mensajero Institucional\v1.2.0.tag"
)

:END
