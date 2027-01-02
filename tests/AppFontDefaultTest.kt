package com.qtools.originos

import org.junit.Assert.*
import org.junit.Test

class AppFontDefaultTest {
    @Test fun newInstallationUsesGeistBodyWithSpaceGroteskAndSpaceMonoRoles(){
        val id=AppFontPolicy.preferredId(null)
        assertEquals("qtf_geist",id)
        assertEquals("fonts/Geist.ttf",AppFontPolicy.builtinAssets[id])
        assertEquals("fonts/SpaceGrotesk.ttf",AppFontPolicy.builtinAssets["qtf_spacegrotesk"])
        assertEquals("fonts/SpaceMono-Regular.ttf",AppFontPolicy.builtinAssets["qtf_spacemono"])
        assertEquals("fonts/SpaceMono-Bold.ttf",AppFontPolicy.builtinAssets["qtf_spacemono_bold"])
        assertEquals("Geist (body)",AppFontPolicy.builtins[id])
        assertTrue(AppFontPolicy.validId("qtf_spacegrotesk"))
        assertTrue(AppFontPolicy.validId("qtf_spacemono"))
        assertEquals("fonts/LibreCaslonText.ttf",AppFontPolicy.builtinAssets["qtf_librecaslon"])
        assertTrue(AppFontPolicy.validId(id))
    }
    @Test fun previousDefaultMigratesToNewRoleBasedStack(){
        assertEquals("qtf_geist",AppFontPolicy.preferredId("qtf_sfprodisplay"))
    }
    @Test fun savedSelectionsAreNotOverwritten(){
        for(id in listOf(AppFontPolicy.SYSTEM,AppFontPolicy.DEFAULT,"qtf_librecaslon","qtf_splash","qtf_"+"2".repeat(32),"unavailable")){
            assertEquals(id,AppFontPolicy.preferredId(id))
        }
    }
}
