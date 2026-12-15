package com.mysticarsenal;

import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

/** Am thanh rieng: nhac danh boss (3 he), am thuc tinh, am mo cong phong an. */
public final class ModSounds {
    public static final DeferredRegister<SoundEvent> SOUNDS = DeferredRegister.create(ForgeRegistries.SOUND_EVENTS, MysticArsenal.MODID);

    public static final RegistryObject<SoundEvent> BOSS_FIRE = reg("music.boss_fire");
    public static final RegistryObject<SoundEvent> BOSS_FROST = reg("music.boss_frost");
    public static final RegistryObject<SoundEvent> BOSS_NATURE = reg("music.boss_nature");
    public static final RegistryObject<SoundEvent> AWAKEN = reg("awaken");
    public static final RegistryObject<SoundEvent> SEAL_OPEN = reg("seal_open");

    @SuppressWarnings("removal")
    private static RegistryObject<SoundEvent> reg(String name) {
        return SOUNDS.register(name, () -> SoundEvent.createVariableRangeEvent(new ResourceLocation(MysticArsenal.MODID, name)));
    }

    private ModSounds() {}
}
