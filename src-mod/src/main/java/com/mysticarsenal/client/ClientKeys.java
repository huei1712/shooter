package com.mysticarsenal.client;

import com.mojang.blaze3d.platform.InputConstants;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.net.ModNetwork;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.RegisterKeyMappingsEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import org.lwjgl.glfw.GLFW;

/** Phim G (chieu chinh) va R (chieu thuc tinh). Doi duoc trong Cai dat > Dieu khien. */
public final class ClientKeys {
    public static final String CATEGORY = "key.categories.mysticarsenal";
    public static final KeyMapping SKILL = new KeyMapping("key.mysticarsenal.skill", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_G, CATEGORY);
    public static final KeyMapping AWAKEN = new KeyMapping("key.mysticarsenal.awaken", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_R, CATEGORY);

    @Mod.EventBusSubscriber(modid = MysticArsenal.MODID, bus = Mod.EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
    public static final class Register {
        @SubscribeEvent
        public static void keys(RegisterKeyMappingsEvent event) {
            event.register(SKILL);
            event.register(AWAKEN);
        }
    }

    @Mod.EventBusSubscriber(modid = MysticArsenal.MODID, value = Dist.CLIENT)
    public static final class Tick {
        @SubscribeEvent
        public static void tick(TickEvent.ClientTickEvent event) {
            if (event.phase != TickEvent.Phase.END || Minecraft.getInstance().player == null) return;
            while (SKILL.consumeClick()) ModNetwork.CHANNEL.sendToServer(new ModNetwork.SkillPacket(0));
            while (AWAKEN.consumeClick()) ModNetwork.CHANNEL.sendToServer(new ModNetwork.SkillPacket(1));
        }
    }

    private ClientKeys() {}
}
