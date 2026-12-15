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
        String id = net.minecraftforge.registries.ForgeRegistries.ITEMS.getKey(stack.getItem()).getPath();
        event.getToolTip().add(2, Component.translatable("tooltip.mysticarsenal.skill_g",
                Component.translatable("gskill.mysticarsenal." + id)).withStyle(ChatFormatting.AQUA));
        event.getToolTip().add(3, Component.translatable("tooltip.mysticarsenal.skill_r",
                        Component.translatable("skill.mysticarsenal." + id))
                .withStyle(lvl >= Awakening.MAX_LEVEL ? ChatFormatting.LIGHT_PURPLE : ChatFormatting.DARK_GRAY));
        java.util.List<com.mysticarsenal.gem.GemType> gems = com.mysticarsenal.gem.Gems.list(stack);
        net.minecraft.network.chat.MutableComponent gemLine = Component.translatable("tooltip.mysticarsenal.gems").withStyle(ChatFormatting.GRAY);
        for (com.mysticarsenal.gem.GemType g : gems) {
            gemLine.append(Component.literal(" [").withStyle(g.color)).append(Component.translatable("item.mysticarsenal." + g.id).withStyle(g.color)).append(Component.literal("]").withStyle(g.color));
        }
        int free = com.mysticarsenal.gem.Gems.slots(stack) - gems.size();
        for (int i = 0; i < free; i++) gemLine.append(Component.literal(" [ ]").withStyle(ChatFormatting.DARK_GRAY));
        event.getToolTip().add(event.getToolTip().size(), gemLine);
        int bonus = Math.round((Awakening.damageMultiplier(stack) - 1) * 100);
        if (bonus > 0) {
            event.getToolTip().add(4, Component.translatable("tooltip.mysticarsenal.bonus", bonus).withStyle(ChatFormatting.GRAY));
        }
    }

    private AwakeningTooltip() {}
}
