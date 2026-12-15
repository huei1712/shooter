package com.mysticarsenal.client;

import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.awaken.Awakening;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.entity.player.ItemTooltipEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

@Mod.EventBusSubscriber(modid = MysticArsenal.MODID, value = Dist.CLIENT)
public final class AwakeningTooltip {

    @SubscribeEvent
    public static void onTooltip(ItemTooltipEvent event) {
        ItemStack stack = event.getItemStack();
        if (!Awakening.isWeapon(stack) || event.getToolTip().isEmpty()) return;
        int lvl = Awakening.level(stack);
        Component line;
        if (lvl >= Awakening.MAX_LEVEL) {
            line = Component.translatable("tooltip.mysticarsenal.awakened").withStyle(ChatFormatting.LIGHT_PURPLE, ChatFormatting.BOLD);
        } else {
            line = Component.translatable("tooltip.mysticarsenal.level", lvl, Awakening.kills(stack), Awakening.nextThreshold(stack))
                    .withStyle(ChatFormatting.YELLOW);
        }
        event.getToolTip().add(1, line);
        int bonus = Math.round((Awakening.damageMultiplier(stack) - 1) * 100);
        if (bonus > 0) {
            event.getToolTip().add(2, Component.translatable("tooltip.mysticarsenal.bonus", bonus).withStyle(ChatFormatting.GRAY));
        }
    }

    private AwakeningTooltip() {}
}
